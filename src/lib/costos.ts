/** Campos que revelan lo que cuesta la mercancía o lo que se gana: un cajero no los ve. */
const CAMPOS_DE_COSTO = new Set(["precioCompra", "costoUnitario", "ganancia", "gananciaUnidad", "margenPct", "valorInventario"]);

/** Copia del dato sin ningún campo de costo o ganancia, a cualquier profundidad. */
export function sinCostos<T>(valor: T): T {
  if (Array.isArray(valor)) return valor.map(sinCostos) as T;
  if (valor && typeof valor === "object" && !(valor instanceof Date)) {
    return Object.fromEntries(Object.entries(valor).filter(([k]) => !CAMPOS_DE_COSTO.has(k)).map(([k, v]) => [k, sinCostos(v)])) as T;
  }
  return valor;
}
