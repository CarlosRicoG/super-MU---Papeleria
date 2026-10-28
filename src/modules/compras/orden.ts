import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { alertasReposicion } from "@/modules/inventario/service";

const pad = (n: number) => String(n).padStart(2, "0");

/** "12:30,7:0" -> Map(12 => 30, 7 => 0). Ignora lo que no sea `id:cantidad` con enteros no negativos. */
export function parsearCantidades(texto: string | undefined): Map<number, number> | undefined {
  if (!texto) return undefined;
  const m = new Map<number, number>();
  for (const par of texto.split(",")) {
    const [a, b] = par.split(":");
    if (!/^\d{1,9}$/.test(a ?? "") || !/^\d{1,9}$/.test(b ?? "")) continue;
    m.set(Number(a), Number(b));
  }
  return m.size ? m : undefined;
}

/**
 * Orden de compra imprimible para un proveedor: los productos que hay que reponer (mismo criterio que las alertas),
 * con la cantidad sugerida o la que se haya ajustado. Cantidad 0 quita la línea; productos que no tocan se ignoran.
 */
export async function ordenDeCompra(supplierId: number, cantidades?: Map<number, number>, ahora: Date = new Date()) {
  const proveedor = await db.supplier.findUnique({
    where: { id: supplierId },
    select: { id: true, nombre: true, empresa: true, nit: true, telefono: true, whatsapp: true, correo: true, direccion: true, contacto: true },
  });
  if (!proveedor) throw new ApiError(404, "Proveedor no encontrado");

  const { grupos } = await alertasReposicion();
  const base = grupos.find((g) => g.proveedor?.id === supplierId)?.productos ?? [];
  const lineas = base
    .map((p) => {
      const cantidad = cantidades?.get(p.id) ?? p.sugerido;
      return { productId: p.id, nombre: p.nombre, sku: p.sku, unidad: p.unidad, stockActual: p.stockActual, cantidad, costoUnitario: p.precioCompra, subtotal: cantidad * p.precioCompra };
    })
    .filter((l) => l.cantidad > 0);

  const fecha = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}`;
  return { numero: `OC-${fecha.replaceAll("-", "")}-${supplierId}`, fecha, proveedor, lineas, total: lineas.reduce((s, l) => s + l.subtotal, 0) };
}

export type OrdenDeCompra = Awaited<ReturnType<typeof ordenDeCompra>>;
