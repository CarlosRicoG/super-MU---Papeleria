/** Billetes y monedas de pesos colombianos, de mayor a menor, para contar el efectivo del cajón al cerrar la caja. */
export const DENOMINACIONES = [
  { valor: 100000, tipo: "billete" },
  { valor: 50000, tipo: "billete" },
  { valor: 20000, tipo: "billete" },
  { valor: 10000, tipo: "billete" },
  { valor: 5000, tipo: "billete" },
  { valor: 2000, tipo: "billete" },
  { valor: 1000, tipo: "moneda" },
  { valor: 500, tipo: "moneda" },
  { valor: 200, tipo: "moneda" },
  { valor: 100, tipo: "moneda" },
  { valor: 50, tipo: "moneda" },
] as const;

/** Cantidad de piezas por denominación, por ejemplo `{ 50000: 3, 1000: 12 }`. */
export type Conteo = Record<number, number>;

/** Suma el conteo ignorando cantidades vacías, negativas o con decimales. */
export function totalConteo(conteo: Conteo): number {
  let total = 0;
  for (const { valor } of DENOMINACIONES) {
    const cantidad = Math.floor(Number(conteo[valor]));
    if (Number.isFinite(cantidad) && cantidad > 0) total += cantidad * valor;
  }
  return total;
}
