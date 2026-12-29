import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** Cuántos kits se pueden armar con el stock actual de los componentes. */
export const stockDeKit = (items: { cantidad: number; component: { stockActual: number } }[]) =>
  items.length === 0 ? 0 : Math.max(Math.min(...items.map((i) => Math.floor(i.component.stockActual / i.cantidad))), 0);

/** Los kits guardan su stock calculado para que listas, alertas y la pantalla de venta funcionen igual que con cualquier producto. */
export async function recalcularKits(tx: Tx, componentIds: number[]) {
  const enlaces = await tx.kitItem.findMany({ where: { componentId: { in: componentIds } }, select: { kitId: true } });
  for (const kitId of new Set(enlaces.map((e) => e.kitId))) {
    const items = await tx.kitItem.findMany({ where: { kitId }, select: { cantidad: true, component: { select: { stockActual: true } } } });
    await tx.product.update({ where: { id: kitId }, data: { stockActual: stockDeKit(items) } });
  }
}

/** Costo de armar un kit con los precios de compra de hoy. */
export async function costoDeKit(tx: Tx, kitId: number) {
  const items = await tx.kitItem.findMany({ where: { kitId }, select: { cantidad: true, component: { select: { precioCompra: true } } } });
  return items.reduce((s, i) => s + i.cantidad * i.component.precioCompra, 0);
}

/** Lo que realmente se mueve en inventario por `cantidad` unidades de un producto: él mismo, o sus componentes si es kit. */
export async function expandirProducto(tx: Tx, productId: number, cantidad: number) {
  const kit = await tx.product.findUnique({ where: { id: productId }, select: { esKit: true, precioCompra: true } });
  if (!kit?.esKit) return [{ productId, cantidad, costoUnitario: kit?.precioCompra ?? 0 }];
  const items = await tx.kitItem.findMany({ where: { kitId: productId }, select: { componentId: true, cantidad: true, component: { select: { precioCompra: true } } } });
  return items.map((i) => ({ productId: i.componentId, cantidad: i.cantidad * cantidad, costoUnitario: i.component.precioCompra }));
}
