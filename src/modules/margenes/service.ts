import { z } from "zod";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { idPositivo } from "@/lib/zod-utils";

export const OBJETIVO_POR_DEFECTO = 30;

export const aplicarMargenesSchema = z.object({
  items: z
    .array(z.object({ productId: idPositivo("Elige un producto"), precioVenta: z.number().int().positive("El precio debe ser mayor que cero").max(2_000_000_000) }))
    .min(1, "No hay precios que cambiar")
    .max(500),
});

/** Precio mínimo (redondeado hacia arriba a la centena) con el que el producto deja `objetivo`% de margen sobre el precio de venta. */
export const precioParaMargen = (costo: number, objetivo: number) => Math.ceil(costo / (1 - objetivo / 100) / 100) * 100;

export type FilaMargen = {
  id: number; nombre: string; categoria: string; costo: number; costoAnterior: number | null; precioVenta: number;
  margen: number; sugerido: number; estado: "BAJO_COSTO" | "SUBIO_COSTO" | "MARGEN_BAJO";
};

/**
 * Productos cuyo margen no alcanza el objetivo o cuyo costo subió en la última compra.
 * Orden: primero los que se venden por debajo del costo.
 */
export async function margenesEnRiesgo(objetivo = OBJETIVO_POR_DEFECTO) {
  if (!Number.isFinite(objetivo) || objetivo < 1 || objetivo > 90) throw new ApiError(400, "El margen objetivo debe estar entre 1 y 90");
  const productos = await db.product.findMany({
    where: { activo: true, esKit: false, precioCompra: { gt: 0 } },
    select: { id: true, nombre: true, precioCompra: true, precioVenta: true, category: { select: { nombre: true } } },
  });
  const compras = await db.purchaseItem.findMany({
    where: { purchase: { estado: "CONFIRMADA" }, productId: { in: productos.map((p) => p.id) } },
    orderBy: { id: "desc" },
    select: { productId: true, precioUnitario: true },
  });
  // Los dos últimos costos de compra de cada producto (el más reciente primero).
  const ultimos = new Map<number, number[]>();
  for (const c of compras) {
    const l = ultimos.get(c.productId) ?? [];
    if (l.length < 2) ultimos.set(c.productId, [...l, c.precioUnitario]);
  }

  const filas: FilaMargen[] = [];
  for (const p of productos) {
    const margen = p.precioVenta > 0 ? Math.round(((p.precioVenta - p.precioCompra) / p.precioVenta) * 1000) / 10 : -100;
    const [reciente, anterior] = ultimos.get(p.id) ?? [];
    const subio = reciente !== undefined && anterior !== undefined && reciente > anterior;
    const estado = p.precioVenta <= p.precioCompra ? "BAJO_COSTO" : margen < objetivo ? (subio ? "SUBIO_COSTO" : "MARGEN_BAJO") : subio && margen < objetivo + 10 ? "SUBIO_COSTO" : null;
    if (!estado) continue;
    filas.push({
      id: p.id, nombre: p.nombre, categoria: p.category.nombre, costo: p.precioCompra, costoAnterior: subio ? anterior! : null,
      precioVenta: p.precioVenta, margen, sugerido: precioParaMargen(p.precioCompra, objetivo), estado,
    });
  }
  const peso = { BAJO_COSTO: 0, SUBIO_COSTO: 1, MARGEN_BAJO: 2 } as const;
  filas.sort((a, b) => peso[a.estado] - peso[b.estado] || a.margen - b.margen);
  return { objetivo, filas, bajoCosto: filas.filter((f) => f.estado === "BAJO_COSTO").length };
}

/** Sube los precios elegidos (nunca los baja por esta vía). Todo o nada y con auditoría. */
export async function aplicarPrecios(actorId: number, items: { productId: number; precioVenta: number }[]) {
  const ids = items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, "Hay productos repetidos");
  return db.$transaction(async (tx) => {
    const productos = new Map((await tx.product.findMany({ where: { id: { in: ids } } })).map((p) => [p.id, p]));
    for (const it of items) {
      const p = productos.get(it.productId);
      if (!p) throw new ApiError(404, `Producto ${it.productId} no encontrado`);
      if (p.esKit) throw new ApiError(400, `"${p.nombre}" es un kit: cambia su precio desde Kits y packs`);
      if (it.precioVenta <= p.precioVenta) throw new ApiError(400, `El nuevo precio de "${p.nombre}" debe ser mayor que el actual`);
      await tx.product.update({ where: { id: p.id }, data: { precioVenta: it.precioVenta } });
      await registrarAuditoria(tx, { userId: actorId, accion: "PRODUCTO_ACTUALIZADO", entidad: "Product", entidadId: p.id, detalle: { precioVenta: it.precioVenta, anterior: p.precioVenta, origen: "margenes" } });
    }
    return { actualizados: items.length };
  });
}
