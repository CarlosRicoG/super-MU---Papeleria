import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";

export type DatosMovimiento = {
  productId: number;
  tipo: "ENTRADA" | "SALIDA";
  motivo: string;
  cantidad: number;
  costoUnitario?: number;
  userId: number;
  refTipo?: string;
  refId?: number;
  observacion?: string;
  permitirNegativo?: boolean;
};

/**
 * Única vía para cambiar el stock: crea el movimiento y actualiza `stockActual` juntos.
 * Debe llamarse dentro de una transacción (`db.$transaction`).
 */
export async function registrarMovimiento(tx: Prisma.TransactionClient, d: DatosMovimiento) {
  if (!Number.isInteger(d.cantidad) || d.cantidad <= 0) {
    throw new ApiError(400, "La cantidad debe ser un número entero mayor que cero");
  }

  const producto = await tx.product.findUnique({ where: { id: d.productId }, select: { id: true } });
  if (!producto) throw new ApiError(404, "Producto no encontrado");

  if (d.tipo === "ENTRADA") {
    await tx.product.update({ where: { id: d.productId }, data: { stockActual: { increment: d.cantidad } } });
  } else if (d.permitirNegativo) {
    await tx.product.update({ where: { id: d.productId }, data: { stockActual: { decrement: d.cantidad } } });
  } else {
    // Descuento condicional y atómico: nunca deja el stock por debajo de cero.
    const { count } = await tx.product.updateMany({
      where: { id: d.productId, stockActual: { gte: d.cantidad } },
      data: { stockActual: { decrement: d.cantidad } },
    });
    if (count === 0) throw new ApiError(409, "No hay stock suficiente");
  }

  return tx.inventoryMovement.create({
    data: {
      productId: d.productId,
      tipo: d.tipo,
      motivo: d.motivo,
      cantidad: d.cantidad,
      costoUnitario: d.costoUnitario ?? 0,
      userId: d.userId,
      refTipo: d.refTipo ?? null,
      refId: d.refId ?? null,
      observacion: d.observacion ?? null,
    },
  });
}
