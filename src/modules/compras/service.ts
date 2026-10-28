import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import { registrarMovimiento } from "@/modules/inventario/service";
import type { AbonoInput, CrearCompraInput, ListarComprasInput } from "./schema";

const detalleInclude = {
  supplier: { select: { id: true, nombre: true } },
  user: { select: { id: true, nombre: true } },
  items: { include: { product: { select: { id: true, nombre: true, sku: true, unidad: true } } }, orderBy: { id: "asc" } },
  payments: { include: { user: { select: { id: true, nombre: true } } }, orderBy: [{ fecha: "asc" }, { id: "asc" }] },
} satisfies Prisma.PurchaseInclude;

const estadoDePago = (total: number, pagado: number) => (pagado >= total ? "PAGADA" : pagado > 0 ? "PARCIAL" : "PENDIENTE");

export async function obtenerCompra(id: number) {
  const c = await db.purchase.findUnique({ where: { id }, include: detalleInclude });
  if (!c) throw new ApiError(404, "Compra no encontrada");
  return c;
}

export async function listarCompras(f: ListarComprasInput) {
  const where: Prisma.PurchaseWhereInput = {};
  if (f.supplierId) where.supplierId = f.supplierId;
  if (f.estado) where.estado = f.estado;
  if (f.estadoPago) where.estadoPago = f.estadoPago;
  if (f.q) where.OR = [{ nroFactura: { contains: f.q } }, { supplier: { nombre: { contains: f.q } } }];
  if (f.desde || f.hasta) {
    where.fecha = { ...(f.desde ? { gte: inicioDelDia(f.desde) } : {}), ...(f.hasta ? { lte: finDelDia(f.hasta) } : {}) };
  }
  const [total, items] = await Promise.all([
    db.purchase.count({ where }),
    db.purchase.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { supplier: { select: { id: true, nombre: true } }, user: { select: { id: true, nombre: true } }, _count: { select: { items: true } } },
    }),
  ]);
  return { items, total, page: f.page, pageSize: f.pageSize };
}

export async function crearCompra(actorId: number, input: CrearCompraInput) {
  const proveedor = await db.supplier.findUnique({ where: { id: input.supplierId } });
  if (!proveedor || !proveedor.activo) throw new ApiError(400, "El proveedor no existe o está desactivado");

  const ids = input.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, "Hay un producto repetido: junta las cantidades en una sola línea");
  const productos = await db.product.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true, activo: true } });
  if (productos.length !== ids.length) throw new ApiError(400, "Alguno de los productos no existe");
  const inactivo = productos.find((p) => !p.activo);
  if (inactivo) throw new ApiError(400, `El producto "${inactivo.nombre}" está desactivado`);

  const total = input.items.reduce((s, i) => s + i.cantidad * i.precioUnitario, 0);
  if (total > 2_000_000_000) throw new ApiError(400, "El total de la compra es demasiado grande");
  if (input.pago && input.pago.valor > total) throw new ApiError(400, "El pago no puede ser mayor que el total de la compra");

  const ahora = new Date();
  let fecha = ahora;
  if (input.fecha) {
    const inicio = inicioDelDia(input.fecha);
    if (inicio.getTime() > ahora.getTime()) throw new ApiError(400, "La fecha no puede ser futura");
    const mismoDia = inicio.toDateString() === ahora.toDateString();
    fecha = mismoDia ? ahora : new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate(), 12, 0, 0);
  }

  if (input.nroFactura) {
    const previas = await db.purchase.findMany({ where: { supplierId: proveedor.id, estado: "CONFIRMADA", nroFactura: { not: null } }, select: { nroFactura: true } });
    if (previas.some((p) => p.nroFactura!.trim().toLowerCase() === input.nroFactura!.toLowerCase())) {
      throw new ApiError(409, "Ya registraste esa factura de este proveedor");
    }
  }

  const pagado = input.pago?.valor ?? 0;
  let vencimiento: Date | null = null;
  if (input.vencimiento) {
    vencimiento = new Date(inicioDelDia(input.vencimiento).getTime() + 12 * 3600_000);
    if (vencimiento.getTime() < new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime()) {
      throw new ApiError(400, "El vencimiento no puede ser anterior a la fecha de la compra");
    }
  } else if (pagado < total) {
    vencimiento = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 30, 12, 0, 0);
  }
  return db.$transaction(async (tx) => {
    const compra = await tx.purchase.create({
      data: {
        supplierId: proveedor.id, fecha, nroFactura: input.nroFactura ?? null, vencimiento, total, pagado, estadoPago: estadoDePago(total, pagado),
        estado: "CONFIRMADA", userId: actorId, notas: input.notas ?? null,
        items: { create: input.items.map((i) => ({ productId: i.productId, cantidad: i.cantidad, precioUnitario: i.precioUnitario, subtotal: i.cantidad * i.precioUnitario })) },
        ...(input.pago ? { payments: { create: { valor: input.pago.valor, metodo: input.pago.metodo, fecha, userId: actorId } } } : {}),
      },
    });
    for (const i of input.items) {
      await registrarMovimiento(tx, {
        productId: i.productId, tipo: "ENTRADA", motivo: "COMPRA", cantidad: i.cantidad, costoUnitario: i.precioUnitario,
        userId: actorId, refTipo: "Purchase", refId: compra.id,
      });
      await tx.product.update({ where: { id: i.productId }, data: { precioCompra: i.precioUnitario } });
    }
    await registrarAuditoria(tx, {
      userId: actorId, accion: "COMPRA_CONFIRMADA", entidad: "Purchase", entidadId: compra.id,
      detalle: { proveedor: proveedor.nombre, total, pagado, productos: input.items.length },
    });
    return tx.purchase.findUniqueOrThrow({ where: { id: compra.id }, include: detalleInclude });
  });
}

export async function abonarCompra(actorId: number, id: number, input: AbonoInput) {
  return db.$transaction(async (tx) => {
    const c = await tx.purchase.findUnique({ where: { id } });
    if (!c) throw new ApiError(404, "Compra no encontrada");
    if (c.estado !== "CONFIRMADA") throw new ApiError(409, "La compra está anulada: no admite abonos");
    const saldo = c.total - c.pagado;
    if (saldo <= 0) throw new ApiError(409, "La compra ya está saldada");
    if (input.valor > saldo) throw new ApiError(409, "El abono supera el saldo pendiente de la compra");

    const pagado = c.pagado + input.valor;
    await tx.purchasePayment.create({ data: { purchaseId: id, valor: input.valor, metodo: input.metodo, userId: actorId } });
    await tx.purchase.update({ where: { id }, data: { pagado, estadoPago: estadoDePago(c.total, pagado) } });
    await registrarAuditoria(tx, {
      userId: actorId, accion: "COMPRA_ABONO", entidad: "Purchase", entidadId: id,
      detalle: { valor: input.valor, metodo: input.metodo, saldoRestante: c.total - pagado },
    });
    return tx.purchase.findUniqueOrThrow({ where: { id }, include: detalleInclude });
  });
}

/** Anula la compra devolviendo el stock. Si parte de esa mercancía ya se vendió, no se puede y no cambia nada. */
export async function anularCompra(actorId: number, id: number, motivo: string) {
  return db.$transaction(async (tx) => {
    const c = await tx.purchase.findUnique({ where: { id }, include: { items: { include: { product: { select: { nombre: true } } } } } });
    if (!c) throw new ApiError(404, "Compra no encontrada");
    if (c.estado === "ANULADA") throw new ApiError(409, "La compra ya estaba anulada");

    for (const i of c.items) {
      try {
        await registrarMovimiento(tx, {
          productId: i.productId, tipo: "SALIDA", motivo: "ANULACION_COMPRA", cantidad: i.cantidad, costoUnitario: i.precioUnitario,
          userId: actorId, refTipo: "Purchase", refId: id, observacion: motivo,
        });
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          throw new ApiError(409, `No se puede anular: ya se vendió o usó parte de "${i.product.nombre}" y no alcanza el stock para devolverlo`);
        }
        throw e;
      }
    }
    await tx.purchase.update({ where: { id }, data: { estado: "ANULADA" } });
    await registrarAuditoria(tx, {
      userId: actorId, accion: "COMPRA_ANULADA", entidad: "Purchase", entidadId: id,
      detalle: { motivo, total: c.total, pagado: c.pagado },
    });
    return tx.purchase.findUniqueOrThrow({ where: { id }, include: detalleInclude });
  });
}
