import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { costoDeKit, recalcularKits, stockDeKit } from "@/modules/inventario/kits";
import type { CrearKitInput } from "./schema";

export async function listarKits() {
  const kits = await db.product.findMany({
    where: { esKit: true },
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
    include: { componentes: { include: { component: { select: { id: true, nombre: true, stockActual: true, precioCompra: true, unidad: true } } } } },
  });
  return kits.map((k) => ({
    id: k.id, nombre: k.nombre, activo: k.activo, precioVenta: k.precioVenta, stockActual: stockDeKit(k.componentes),
    costo: k.componentes.reduce((s, i) => s + i.cantidad * i.component.precioCompra, 0),
    componentes: k.componentes.map((i) => ({ productId: i.componentId, nombre: i.component.nombre, cantidad: i.cantidad, stockActual: i.component.stockActual })),
  }));
}

export async function crearKit(actorId: number, d: CrearKitInput) {
  const ids = d.componentes.map((c) => c.productId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, "Hay un componente repetido: junta las cantidades en una sola línea");
  try {
    return await db.$transaction(async (tx) => {
      if (!(await tx.category.findUnique({ where: { id: d.categoryId } }))) throw new ApiError(400, "La categoría no existe");
      const comps = await tx.product.findMany({ where: { id: { in: ids } } });
      if (comps.length !== ids.length) throw new ApiError(400, "Alguno de los componentes no existe");
      for (const c of comps) {
        if (c.esKit) throw new ApiError(400, `"${c.nombre}" ya es un kit: un kit no puede llevar otro kit`);
        if (!c.activo) throw new ApiError(400, `"${c.nombre}" está desactivado`);
      }
      const kit = await tx.product.create({
        data: {
          nombre: d.nombre, categoryId: d.categoryId, sku: d.sku ?? null, barcode: d.barcode ?? null, tipo: "VENTA",
          esKit: true, precioVenta: d.precioVenta, unidad: "kit",
          componentes: { create: d.componentes.map((c) => ({ componentId: c.productId, cantidad: c.cantidad })) },
        },
      });
      await tx.product.update({ where: { id: kit.id }, data: { precioCompra: await costoDeKit(tx, kit.id) } });
      await recalcularKits(tx, ids);
      await registrarAuditoria(tx, { userId: actorId, accion: "KIT_CREADO", entidad: "Product", entidadId: kit.id, detalle: { nombre: d.nombre, componentes: d.componentes } });
      return tx.product.findUniqueOrThrow({ where: { id: kit.id } });
    });
  } catch (e) {
    if (typeof e === "object" && e && "code" in e && (e as { code: string }).code === "P2002") throw new ApiError(409, "Ya existe un producto con ese SKU o código de barras");
    throw e;
  }
}
