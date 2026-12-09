import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import type { ActualizarClienteInput, AbonoInput, CrearClienteInput, ListarClientesInput } from "./schema";

type Cliente = Prisma.TransactionClient | typeof db;

const norm = (s: string) => s.trim().toLowerCase();

/** Fiado, abonado y saldo por cliente. Solo cuentan ventas COMPLETADAS: una venta anulada deja de deberse. */
export async function saldosDe(c: Cliente, ids: number[]) {
  const [fiados, abonos] = await Promise.all([
    c.salePayment.findMany({
      where: { metodo: "FIADO", sale: { estado: "COMPLETADA", customerId: { in: ids } } },
      select: { valor: true, sale: { select: { customerId: true } } },
    }),
    c.customerPayment.groupBy({ by: ["customerId"], where: { customerId: { in: ids } }, _sum: { valor: true } }),
  ]);
  const mapa = new Map<number, { fiado: number; abonado: number; saldo: number }>();
  const fila = (id: number) => mapa.get(id) ?? mapa.set(id, { fiado: 0, abonado: 0, saldo: 0 }).get(id)!;
  for (const f of fiados) fila(f.sale.customerId!).fiado += f.valor;
  for (const a of abonos) fila(a.customerId).abonado += a._sum.valor ?? 0;
  for (const id of ids) {
    const r = fila(id);
    r.saldo = r.fiado - r.abonado;
  }
  return mapa;
}

export async function saldoDe(c: Cliente, id: number) {
  return (await saldosDe(c, [id])).get(id)?.saldo ?? 0;
}

/** Verifica que el cliente exista, esté activo y que la nueva deuda no pase su cupo. */
export async function validarCredito(c: Cliente, customerId: number, nuevoFiado: number) {
  const cli = await c.customer.findUnique({ where: { id: customerId } });
  if (!cli) throw new ApiError(400, "El cliente no existe");
  if (!cli.activo) throw new ApiError(400, `"${cli.nombre}" está desactivado`);
  if (nuevoFiado > 0 && cli.limiteCredito !== null) {
    const saldo = await saldoDe(c, customerId);
    if (saldo + nuevoFiado > cli.limiteCredito) {
      const libre = Math.max(cli.limiteCredito - saldo, 0);
      throw new ApiError(409, `"${cli.nombre}" superaría su cupo de crédito (le quedan ${libre.toLocaleString("es-CO")} disponibles)`);
    }
  }
}

async function validarUnico(d: { nombre?: string; documento?: string | null }, exceptoId?: number) {
  const todos = await db.customer.findMany({ select: { id: true, nombre: true, documento: true } });
  const otros = todos.filter((c) => c.id !== exceptoId);
  if (d.documento && otros.some((c) => c.documento && norm(c.documento) === norm(d.documento!))) {
    throw new ApiError(409, "Ya existe un cliente con ese documento");
  }
  if (d.nombre !== undefined && otros.some((c) => norm(c.nombre) === norm(d.nombre!))) {
    throw new ApiError(409, "Ya existe un cliente con ese nombre");
  }
}

export async function listarClientes(f: ListarClientesInput) {
  const where: Prisma.CustomerWhereInput = {};
  if (f.q) where.OR = [{ nombre: { contains: f.q } }, { documento: { contains: f.q } }, { telefono: { contains: f.q } }];
  if (f.estado !== "todos") where.activo = f.estado === "activo";

  if (f.conDeuda === "1") {
    // El saldo se calcula, así que se filtra sobre todos los que coinciden y luego se pagina.
    const todos = await db.customer.findMany({ where, orderBy: [{ nombre: "asc" }, { id: "asc" }] });
    const saldos = await saldosDe(db, todos.map((c) => c.id));
    const conDeuda = todos.filter((c) => (saldos.get(c.id)?.saldo ?? 0) > 0);
    const items = conDeuda.slice((f.page - 1) * f.pageSize, f.page * f.pageSize).map((c) => ({ ...c, ...saldos.get(c.id)! }));
    return { items, total: conDeuda.length, page: f.page, pageSize: f.pageSize };
  }

  const [total, filas] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({ where, orderBy: [{ nombre: "asc" }, { id: "asc" }], skip: (f.page - 1) * f.pageSize, take: f.pageSize }),
  ]);
  const saldos = await saldosDe(db, filas.map((c) => c.id));
  return { items: filas.map((c) => ({ ...c, ...(saldos.get(c.id) ?? { fiado: 0, abonado: 0, saldo: 0 }) })), total, page: f.page, pageSize: f.pageSize };
}

/** Totales para la cabecera de la pantalla: cuánto se debe en total y cuántos clientes deben. */
export async function resumenClientes() {
  const clientes = await db.customer.findMany({ select: { id: true } });
  const saldos = await saldosDe(db, clientes.map((c) => c.id));
  let porCobrar = 0;
  let deudores = 0;
  for (const s of saldos.values()) if (s.saldo > 0) { porCobrar += s.saldo; deudores++; }
  return { clientes: clientes.length, deudores, porCobrar };
}

export async function obtenerCliente(id: number) {
  const c = await db.customer.findUnique({
    where: { id },
    include: {
      abonos: { orderBy: [{ fecha: "desc" }, { id: "desc" }], take: 50, include: { user: { select: { nombre: true } } } },
      sales: {
        where: { estado: "COMPLETADA", pagos: { some: { metodo: "FIADO" } } },
        orderBy: [{ fecha: "desc" }, { id: "desc" }],
        take: 50,
        select: { id: true, nro: true, fecha: true, total: true, pagos: { select: { metodo: true, valor: true } } },
      },
    },
  });
  if (!c) throw new ApiError(404, "Cliente no encontrado");
  const s = (await saldosDe(db, [id])).get(id) ?? { fiado: 0, abonado: 0, saldo: 0 };
  return { ...c, ...s, ventasFiadas: c.sales.map((v) => ({ id: v.id, nro: v.nro, fecha: v.fecha, total: v.total, fiado: v.pagos.filter((p) => p.metodo === "FIADO").reduce((t, p) => t + p.valor, 0) })), sales: undefined };
}

export async function crearCliente(actorId: number, d: CrearClienteInput) {
  await validarUnico(d);
  const cliente = await db.customer.create({
    data: { nombre: d.nombre, documento: d.documento ?? null, telefono: d.telefono ?? null, notas: d.notas ?? null, limiteCredito: d.limiteCredito ?? null },
  });
  await registrarAuditoria(db, { userId: actorId, accion: "CLIENTE_CREADO", entidad: "Customer", entidadId: cliente.id, detalle: { nombre: cliente.nombre } });
  return cliente;
}

export async function actualizarCliente(actorId: number, id: number, d: ActualizarClienteInput) {
  const actual = await db.customer.findUnique({ where: { id } });
  if (!actual) throw new ApiError(404, "Cliente no encontrado");
  await validarUnico(d, id);
  if (d.activo === false && (await saldoDe(db, id)) > 0) throw new ApiError(409, "No se puede desactivar: el cliente todavía tiene saldo pendiente");
  const cliente = await db.customer.update({ where: { id }, data: d });
  await registrarAuditoria(db, { userId: actorId, accion: "CLIENTE_ACTUALIZADO", entidad: "Customer", entidadId: id, detalle: d });
  return cliente;
}

/** Abono a la deuda. En efectivo entra a la caja abierta del usuario; por otros medios no mueve el efectivo. */
export async function registrarAbono(actorId: number, id: number, d: AbonoInput) {
  return db.$transaction(async (tx) => {
    const cli = await tx.customer.findUnique({ where: { id } });
    if (!cli) throw new ApiError(404, "Cliente no encontrado");
    const saldo = await saldoDe(tx, id);
    if (saldo <= 0) throw new ApiError(409, "El cliente no tiene saldo pendiente");
    if (d.valor > saldo) throw new ApiError(409, `El abono supera el saldo pendiente (${saldo.toLocaleString("es-CO")})`);
    let sessionId: number | null = null;
    if (d.metodo === "EFECTIVO") {
      const sesion = await tx.cashSession.findFirst({ where: { userId: actorId, estado: "ABIERTA" } });
      if (!sesion) throw new ApiError(409, "Abre la caja para recibir un abono en efectivo, o elige otro método");
      sessionId = sesion.id;
    }
    const abono = await tx.customerPayment.create({ data: { customerId: id, valor: d.valor, metodo: d.metodo, nota: d.nota ?? null, userId: actorId } });
    if (sessionId !== null) {
      await tx.cashEntry.create({
        data: { sessionId, tipo: "INGRESO", valor: d.valor, concepto: `Abono de ${cli.nombre}`, categoria: "Abonos de clientes", esGasto: false, metodoPago: "EFECTIVO", userId: actorId },
      });
    }
    await registrarAuditoria(tx, { userId: actorId, accion: "ABONO_CLIENTE", entidad: "Customer", entidadId: id, detalle: { valor: d.valor, metodo: d.metodo, saldoAntes: saldo } });
    return { abono, saldo: saldo - d.valor };
  });
}
