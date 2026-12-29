import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import type { CrearPromoInput } from "./schema";

type Cliente = Pick<typeof db, "promotion">;

/** Promociones activas y dentro de su vigencia en `ahora`. */
export function promosVigentes(c: Cliente, ahora = new Date()) {
  return c.promotion.findMany({
    where: { activo: true, AND: [{ OR: [{ desde: null }, { desde: { lte: ahora } }] }, { OR: [{ hasta: null }, { hasta: { gte: ahora } }] }] },
    orderBy: { id: "asc" },
  });
}

export async function listarPromos() {
  const promos = await db.promotion.findMany({
    orderBy: [{ activo: "desc" }, { id: "desc" }],
    include: { product: { select: { nombre: true } }, category: { select: { nombre: true } } },
  });
  const vigentes = new Set((await promosVigentes(db)).map((p) => p.id));
  return promos.map((p) => ({ ...p, vigente: vigentes.has(p.id) }));
}

export async function crearPromo(actorId: number, d: CrearPromoInput) {
  if (d.productId) {
    const p = await db.product.findUnique({ where: { id: d.productId } });
    if (!p || p.tipo !== "VENTA") throw new ApiError(400, "El producto no existe o no es de venta");
  }
  if (d.categoryId && !(await db.category.findUnique({ where: { id: d.categoryId } }))) throw new ApiError(400, "La categoría no existe");
  const promo = await db.promotion.create({
    data: {
      nombre: d.nombre, tipo: d.tipo, productId: d.productId ?? null, categoryId: d.categoryId ?? null, cantidadMin: d.cantidadMin, valor: d.valor,
      desde: d.desde ? inicioDelDia(d.desde) : null, hasta: d.hasta ? finDelDia(d.hasta) : null,
    },
  });
  await registrarAuditoria(db, { userId: actorId, accion: "PROMO_CREADA", entidad: "Promotion", entidadId: promo.id, detalle: { nombre: d.nombre, tipo: d.tipo } });
  return promo;
}

export async function activarPromo(actorId: number, id: number, activo: boolean) {
  if (!(await db.promotion.findUnique({ where: { id } }))) throw new ApiError(404, "Promoción no encontrada");
  const promo = await db.promotion.update({ where: { id }, data: { activo } });
  await registrarAuditoria(db, { userId: actorId, accion: activo ? "PROMO_ACTIVADA" : "PROMO_DESACTIVADA", entidad: "Promotion", entidadId: id });
  return promo;
}
