import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import type { CrearGastoInput, ListarGastosInput, ListarSesionesInput } from "./schema";

type Cliente = Prisma.TransactionClient | typeof db;

/** Cifras de una sesión de caja. Solo cuentan ventas COMPLETADAS y movimientos en EFECTIVO. */
export async function resumenSesion(c: Cliente, sessionId: number, montoInicial: number) {
  const [ventas, movimientos] = await Promise.all([
    c.sale.findMany({ where: { cashSessionId: sessionId, estado: "COMPLETADA" }, select: { pagos: { select: { metodo: true, valor: true } } } }),
    c.cashEntry.findMany({ where: { sessionId, metodoPago: "EFECTIVO" }, select: { tipo: true, valor: true } }),
  ]);
  const porMetodo = new Map<string, number>();
  for (const v of ventas) for (const p of v.pagos) porMetodo.set(p.metodo, (porMetodo.get(p.metodo) ?? 0) + p.valor);
  const suma = (tipo: string) => movimientos.filter((m) => m.tipo === tipo).reduce((s, m) => s + m.valor, 0);
  const efectivoVentas = porMetodo.get("EFECTIVO") ?? 0;
  const ingresos = suma("INGRESO");
  const egresos = suma("EGRESO");
  const retiros = suma("RETIRO");
  return {
    ventas: ventas.length,
    efectivoVentas,
    ingresos,
    egresos,
    retiros,
    efectivoEsperado: montoInicial + efectivoVentas + ingresos - egresos - retiros,
    ventasPorMetodo: [...porMetodo.entries()].map(([metodo, total]) => ({ metodo, total })).sort((a, b) => b.total - a.total),
  };
}

const sesionAbierta = (c: Cliente, userId: number) => c.cashSession.findFirst({ where: { userId, estado: "ABIERTA" } });

export async function abrirCaja(userId: number, montoInicial: number) {
  return db.$transaction(async (tx) => {
    if (await sesionAbierta(tx, userId)) throw new ApiError(409, "Ya tienes una caja abierta");
    const session = await tx.cashSession.create({ data: { userId, montoInicial } });
    await registrarAuditoria(tx, { userId, accion: "CAJA_ABIERTA", entidad: "CashSession", entidadId: session.id, detalle: { montoInicial } });
    return session;
  });
}

export async function cajaActual(userId: number) {
  const session = await sesionAbierta(db, userId);
  if (!session) return { session: null, resumen: null };
  const [resumen, entries] = await Promise.all([
    resumenSesion(db, session.id, session.montoInicial),
    db.cashEntry.findMany({ where: { sessionId: session.id }, orderBy: [{ fecha: "desc" }, { id: "desc" }], take: 50 }),
  ]);
  return { session: { ...session, entries }, resumen };
}

/** Verifica que haya efectivo suficiente para sacar `valor` de la caja. */
export async function validarEfectivo(c: Cliente, session: { id: number; montoInicial: number }, valor: number) {
  const { efectivoEsperado } = await resumenSesion(c, session.id, session.montoInicial);
  if (valor > efectivoEsperado) throw new ApiError(409, `No hay tanto efectivo en caja (hay ${efectivoEsperado.toLocaleString("es-CO")})`);
}

export async function movimientoCaja(userId: number, d: { tipo: "INGRESO" | "EGRESO" | "RETIRO"; valor: number; concepto: string }) {
  return db.$transaction(async (tx) => {
    const session = await sesionAbierta(tx, userId);
    if (!session) throw new ApiError(409, "Abre la caja primero");
    if (d.tipo !== "INGRESO") await validarEfectivo(tx, session, d.valor);
    const entry = await tx.cashEntry.create({
      data: { sessionId: session.id, tipo: d.tipo, valor: d.valor, concepto: d.concepto, esGasto: false, metodoPago: "EFECTIVO", userId },
    });
    await registrarAuditoria(tx, { userId, accion: "CAJA_MOVIMIENTO", entidad: "CashSession", entidadId: session.id, detalle: d });
    return { entry, resumen: await resumenSesion(tx, session.id, session.montoInicial) };
  });
}

export async function cerrarCaja(userId: number, efectivoContado: number) {
  return db.$transaction(async (tx) => {
    const session = await sesionAbierta(tx, userId);
    if (!session) throw new ApiError(409, "No tienes una caja abierta");
    const resumen = await resumenSesion(tx, session.id, session.montoInicial);
    const diferencia = efectivoContado - resumen.efectivoEsperado;
    const cerrada = await tx.cashSession.update({
      where: { id: session.id },
      data: { estado: "CERRADA", cerradaEn: new Date(), efectivoEsperado: resumen.efectivoEsperado, efectivoContado, diferencia },
    });
    await registrarAuditoria(tx, {
      userId, accion: "CAJA_CERRADA", entidad: "CashSession", entidadId: session.id,
      detalle: { esperado: resumen.efectivoEsperado, contado: efectivoContado, diferencia },
    });
    return { session: cerrada, resumen };
  });
}

export async function listarSesiones(f: ListarSesionesInput) {
  const where: Prisma.CashSessionWhereInput = {};
  if (f.estado) where.estado = f.estado;
  if (f.desde || f.hasta) {
    where.abiertaEn = { ...(f.desde ? { gte: inicioDelDia(f.desde) } : {}), ...(f.hasta ? { lte: finDelDia(f.hasta) } : {}) };
  }
  const [total, items] = await Promise.all([
    db.cashSession.count({ where }),
    db.cashSession.findMany({
      where,
      orderBy: [{ abiertaEn: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { user: { select: { id: true, nombre: true } } },
    }),
  ]);
  return { items, total, page: f.page, pageSize: f.pageSize };
}

export async function obtenerSesion(id: number) {
  const session = await db.cashSession.findUnique({
    where: { id },
    include: { user: { select: { id: true, nombre: true } }, entries: { orderBy: [{ fecha: "asc" }, { id: "asc" }], include: { user: { select: { id: true, nombre: true } } } } },
  });
  if (!session) throw new ApiError(404, "Sesión de caja no encontrada");
  return { session, resumen: await resumenSesion(db, session.id, session.montoInicial) };
}

// ---------- gastos ----------

export async function crearGasto(userId: number, d: CrearGastoInput) {
  const ahora = new Date();
  return db.$transaction(async (tx) => {
    let sessionId: number | null = null;
    let fecha = ahora;
    if (d.metodoPago === "EFECTIVO") {
      const session = await sesionAbierta(tx, userId);
      if (!session) throw new ApiError(409, "Abre la caja para pagar en efectivo, o elige otro método de pago");
      await validarEfectivo(tx, session, d.valor);
      sessionId = session.id;
    } else if (d.fecha) {
      const inicio = inicioDelDia(d.fecha);
      if (inicio.getTime() > ahora.getTime()) throw new ApiError(400, "La fecha no puede ser futura");
      fecha = inicio.toDateString() === ahora.toDateString() ? ahora : new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate(), 12, 0, 0);
    }
    const expense = await tx.cashEntry.create({
      data: {
        sessionId, tipo: "EGRESO", valor: d.valor, concepto: d.concepto, categoria: d.categoria, esGasto: true,
        metodoPago: d.metodoPago, comprobanteUrl: d.comprobanteUrl ?? null, userId, fecha,
      },
    });
    await registrarAuditoria(tx, {
      userId, accion: "GASTO_CREADO", entidad: "CashEntry", entidadId: expense.id,
      detalle: { categoria: d.categoria, concepto: d.concepto, valor: d.valor, metodoPago: d.metodoPago },
    });
    return expense;
  });
}

export async function listarGastos(f: ListarGastosInput) {
  const where: Prisma.CashEntryWhereInput = { esGasto: true };
  if (f.categoria) where.categoria = f.categoria;
  if (f.q) where.concepto = { contains: f.q };
  if (f.desde || f.hasta) {
    where.fecha = { ...(f.desde ? { gte: inicioDelDia(f.desde) } : {}), ...(f.hasta ? { lte: finDelDia(f.hasta) } : {}) };
  }
  const [total, items, suma, porCategoria] = await Promise.all([
    db.cashEntry.count({ where }),
    db.cashEntry.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { user: { select: { id: true, nombre: true } } },
    }),
    db.cashEntry.aggregate({ where, _sum: { valor: true } }),
    db.cashEntry.groupBy({ by: ["categoria"], where, _sum: { valor: true }, _count: true }),
  ]);
  return {
    items,
    total,
    page: f.page,
    pageSize: f.pageSize,
    totalValor: suma._sum.valor ?? 0,
    porCategoria: porCategoria
      .map((c) => ({ categoria: c.categoria ?? "Sin categoría", total: c._sum.valor ?? 0, cantidad: c._count }))
      .sort((a, b) => b.total - a.total),
  };
}

export async function eliminarGasto(userId: number, id: number) {
  return db.$transaction(async (tx) => {
    const g = await tx.cashEntry.findUnique({ where: { id }, include: { session: { select: { estado: true } } } });
    if (!g || !g.esGasto) throw new ApiError(404, "Gasto no encontrado");
    if (g.session?.estado === "CERRADA") throw new ApiError(409, "Ese gasto pertenece a una caja ya cerrada: no se puede eliminar");
    await tx.cashEntry.delete({ where: { id } });
    await registrarAuditoria(tx, {
      userId, accion: "GASTO_ELIMINADO", entidad: "CashEntry", entidadId: id,
      detalle: { categoria: g.categoria, concepto: g.concepto, valor: g.valor, metodoPago: g.metodoPago },
    });
    return { id };
  });
}
