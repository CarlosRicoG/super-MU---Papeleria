import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import type { CrearCotizacionInput, ListarCotizacionesInput } from "./schema";

const incluir = { items: { orderBy: { id: "asc" } }, user: { select: { nombre: true } } } satisfies Prisma.QuoteInclude;

/** Una cotización abierta cuya fecha ya pasó se muestra como vencida (no se guarda: se deduce). */
export const estaVencida = (q: { estado: string; vigenteHasta: Date }, ahora = new Date()) => q.estado === "ABIERTA" && q.vigenteHasta.getTime() < ahora.getTime();

export async function crearCotizacion(actorId: number, d: CrearCotizacionInput, ahora = new Date()) {
  const ids = d.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, "Hay un producto repetido: junta las cantidades en una sola línea");
  return db.$transaction(async (tx) => {
    const productos = await tx.product.findMany({ where: { id: { in: ids } } });
    if (productos.length !== ids.length) throw new ApiError(400, "Alguno de los productos no existe");
    const porId = new Map(productos.map((p) => [p.id, p]));
    for (const p of productos) if (!p.activo || p.tipo !== "VENTA") throw new ApiError(400, `"${p.nombre}" no se puede cotizar`);
    if (d.customerId && !(await tx.customer.findUnique({ where: { id: d.customerId } }))) throw new ApiError(400, "El cliente no existe");

    const lineas = d.items.map((i) => {
      const p = porId.get(i.productId)!;
      return { productId: p.id, nombre: p.nombre, cantidad: i.cantidad, precioUnitario: p.precioVenta, subtotal: p.precioVenta * i.cantidad };
    });
    const total = lineas.reduce((s, l) => s + l.subtotal, 0);
    const ultimo = await tx.quote.findFirst({ orderBy: { nro: "desc" }, select: { nro: true } });
    const vigenteHasta = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + d.validezDias, 23, 59, 59, 999);
    const q = await tx.quote.create({
      data: { nro: (ultimo?.nro ?? 0) + 1, fecha: ahora, vigenteHasta, cliente: d.cliente, customerId: d.customerId ?? null, notas: d.notas ?? null, total, userId: actorId, items: { create: lineas } },
      include: incluir,
    });
    await registrarAuditoria(tx, { userId: actorId, accion: "COTIZACION_CREADA", entidad: "Quote", entidadId: q.id, detalle: { nro: q.nro, total, cliente: d.cliente } });
    return q;
  });
}

export async function obtenerCotizacion(id: number) {
  const q = await db.quote.findUnique({ where: { id }, include: incluir });
  if (!q) throw new ApiError(404, "Cotización no encontrada");
  return q;
}

export async function listarCotizaciones(f: ListarCotizacionesInput) {
  const where: Prisma.QuoteWhereInput = {};
  if (f.estado) where.estado = f.estado;
  if (f.q) where.OR = [{ cliente: { contains: f.q } }, ...(/^\d{1,9}$/.test(f.q) ? [{ nro: Number(f.q) }] : [])];
  const [total, items] = await Promise.all([
    db.quote.count({ where }),
    db.quote.findMany({ where, orderBy: [{ fecha: "desc" }, { id: "desc" }], skip: (f.page - 1) * f.pageSize, take: f.pageSize, include: { _count: { select: { items: true } } } }),
  ]);
  return { items: items.map((q) => ({ ...q, vencida: estaVencida(q) })), total, page: f.page, pageSize: f.pageSize };
}

export async function cancelarCotizacion(actorId: number, id: number) {
  const q = await db.quote.findUnique({ where: { id } });
  if (!q) throw new ApiError(404, "Cotización no encontrada");
  if (q.estado !== "ABIERTA") throw new ApiError(409, q.estado === "CONVERTIDA" ? "Ya se convirtió en venta" : "Ya estaba cancelada");
  const r = await db.quote.update({ where: { id }, data: { estado: "CANCELADA" } });
  await registrarAuditoria(db, { userId: actorId, accion: "COTIZACION_CANCELADA", entidad: "Quote", entidadId: id, detalle: { nro: q.nro } });
  return r;
}

/** Lo que el punto de venta necesita para cargar la cotización al carrito, con precios y stock de hoy. */
export async function cotizacionParaVender(id: number) {
  const q = await obtenerCotizacion(id);
  if (q.estado !== "ABIERTA") throw new ApiError(409, q.estado === "CONVERTIDA" ? "Esta cotización ya se convirtió en venta" : "Esta cotización está cancelada");
  const productos = await db.product.findMany({ where: { id: { in: q.items.map((i) => i.productId) } }, include: { category: { select: { id: true, nombre: true } } } });
  const porId = new Map(productos.map((p) => [p.id, p]));
  return {
    id: q.id, nro: q.nro, cliente: q.cliente, customerId: q.customerId, vencida: estaVencida(q),
    items: q.items.flatMap((i) => {
      const p = porId.get(i.productId);
      return p && p.activo && p.tipo === "VENTA" ? [{ ...p, cantidadCotizada: i.cantidad, precioCotizado: i.precioUnitario }] : [];
    }),
    omitidos: q.items.filter((i) => { const p = porId.get(i.productId); return !p || !p.activo || p.tipo !== "VENTA"; }).map((i) => i.nombre),
  };
}
