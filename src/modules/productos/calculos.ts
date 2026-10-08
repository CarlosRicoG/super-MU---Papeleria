export type EstadoStock = "DISPONIBLE" | "BAJO" | "AGOTADO";

type Base = { precioCompra: number; precioVenta: number; stockActual: number; stockMinimo: number };

/** Cálculos derivados del producto. Módulo puro: se usa en servidor y en el navegador. */
export function calcularProducto(p: Base) {
  const gananciaUnidad = p.precioVenta - p.precioCompra;
  const margenPct = p.precioVenta > 0 ? Math.round((gananciaUnidad / p.precioVenta) * 1000) / 10 : 0;
  const valorInventario = p.stockActual * p.precioCompra;
  const estadoStock: EstadoStock =
    p.stockActual <= 0 ? "AGOTADO" : p.stockActual <= p.stockMinimo ? "BAJO" : "DISPONIBLE";
  return { gananciaUnidad, margenPct, valorInventario, estadoStock };
}
