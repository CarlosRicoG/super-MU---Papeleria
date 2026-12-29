/** Promociones automáticas del punto de venta. El mismo cálculo corre en la pantalla (vista previa) y en el servidor (el que vale). */
export const TIPOS_PROMO = ["PORCENTAJE", "LLEVE_PAGUE", "PRECIO_MAYOR"] as const;
export type TipoPromo = (typeof TIPOS_PROMO)[number];

export const ETIQUETA_TIPO_PROMO: Record<TipoPromo, string> = {
  PORCENTAJE: "Porcentaje de descuento",
  LLEVE_PAGUE: "Lleve N, pague M",
  PRECIO_MAYOR: "Precio por mayor",
};

/**
 * - PORCENTAJE: `valor` % de descuento (desde `cantidadMin` unidades).
 * - LLEVE_PAGUE: lleve `cantidadMin`, pague `valor` (3x2 -> cantidadMin 3, valor 2).
 * - PRECIO_MAYOR: desde `cantidadMin` unidades, cada una cuesta `valor`.
 * Aplica a un producto (`productId`) o a toda una categoría (`categoryId`).
 */
export type Promo = {
  id: number;
  nombre: string;
  tipo: string;
  productId: number | null;
  categoryId: number | null;
  cantidadMin: number;
  valor: number;
};

export type LineaPromo = { productId: number; categoryId: number; cantidad: number; precio: number };
export type PromoAplicada = { promoId: number; nombre: string; productId: number; descuento: number };

/** Descuento que da una promo sobre una línea (0 si no aplica). */
export function descuentoDeLinea(p: Promo, l: LineaPromo): number {
  const aplica = p.productId !== null ? p.productId === l.productId : p.categoryId === l.categoryId;
  if (!aplica || l.cantidad < p.cantidadMin) return 0;
  const bruto = l.precio * l.cantidad;
  let d = 0;
  if (p.tipo === "PORCENTAJE") d = Math.round((bruto * p.valor) / 100);
  else if (p.tipo === "LLEVE_PAGUE") d = Math.floor(l.cantidad / p.cantidadMin) * (p.cantidadMin - p.valor) * l.precio;
  else if (p.tipo === "PRECIO_MAYOR") d = Math.max(l.precio - p.valor, 0) * l.cantidad;
  return Math.min(Math.max(d, 0), bruto);
}

/** Por cada línea se aplica la promo que más descuenta (no se acumulan). */
export function calcularPromos(promos: Promo[], lineas: LineaPromo[]) {
  const aplicadas: PromoAplicada[] = [];
  for (const l of lineas) {
    let mejor: PromoAplicada | null = null;
    for (const p of promos) {
      const d = descuentoDeLinea(p, l);
      if (d > (mejor?.descuento ?? 0)) mejor = { promoId: p.id, nombre: p.nombre, productId: l.productId, descuento: d };
    }
    if (mejor) aplicadas.push(mejor);
  }
  return { aplicadas, total: aplicadas.reduce((s, a) => s + a.descuento, 0) };
}

/** Texto corto para mostrar la regla: "3x2", "10% desde 5 u.", "desde 12 u. a $900 c/u". */
export function describirPromo(p: Pick<Promo, "tipo" | "cantidadMin" | "valor">, formato: (n: number) => string): string {
  if (p.tipo === "LLEVE_PAGUE") return `${p.cantidadMin}x${p.valor}`;
  if (p.tipo === "PORCENTAJE") return `${p.valor}%${p.cantidadMin > 1 ? ` desde ${p.cantidadMin} u.` : ""}`;
  return `desde ${p.cantidadMin} u. a ${formato(p.valor)} c/u`;
}
