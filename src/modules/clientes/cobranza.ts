import { db } from "@/lib/db";

const DIA = 86_400_000;

export type Tramos = { corriente: number; dias31a60: number; mas60: number };

/**
 * Reparte lo que se debe por antigüedad: los abonos pagan primero las deudas más viejas (como lo hace cualquier tendero).
 * Devuelve cuánto queda en cada tramo y los días de la deuda más antigua que sigue sin pagar.
 */
export function repartirPorAntiguedad(fiados: { fecha: Date; valor: number }[], abonado: number, ahora: Date) {
  const ordenados = [...fiados].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  let porCubrir = abonado;
  const tramos: Tramos = { corriente: 0, dias31a60: 0, mas60: 0 };
  let masAntigua: number | null = null;
  for (const f of ordenados) {
    const cubierto = Math.min(f.valor, Math.max(porCubrir, 0));
    porCubrir -= cubierto;
    const resto = f.valor - cubierto;
    if (resto <= 0) continue;
    const dias = Math.max(0, Math.floor((ahora.getTime() - f.fecha.getTime()) / DIA));
    masAntigua ??= dias;
    if (dias > 60) tramos.mas60 += resto;
    else if (dias > 30) tramos.dias31a60 += resto;
    else tramos.corriente += resto;
  }
  return { tramos, diasMasAntigua: masAntigua };
}

/** Clientes con saldo, ordenados de la deuda más vieja a la más reciente. */
export async function cobranza(ahora = new Date()) {
  const [fiados, abonos, clientes] = await Promise.all([
    db.salePayment.findMany({
      where: { metodo: "FIADO", sale: { estado: "COMPLETADA", customerId: { not: null } } },
      select: { valor: true, sale: { select: { fecha: true, customerId: true } } },
    }),
    db.customerPayment.groupBy({ by: ["customerId"], _sum: { valor: true } }),
    db.customer.findMany({ select: { id: true, nombre: true, telefono: true, limiteCredito: true } }),
  ]);
  const abonado = new Map(abonos.map((a) => [a.customerId, a._sum.valor ?? 0]));
  const porCliente = new Map<number, { fecha: Date; valor: number }[]>();
  for (const f of fiados) (porCliente.get(f.sale.customerId!) ?? porCliente.set(f.sale.customerId!, []).get(f.sale.customerId!)!).push({ fecha: f.sale.fecha, valor: f.valor });

  const filas = clientes.flatMap((c) => {
    const lista = porCliente.get(c.id) ?? [];
    const saldo = lista.reduce((s, f) => s + f.valor, 0) - (abonado.get(c.id) ?? 0);
    if (saldo <= 0) return [];
    const { tramos, diasMasAntigua } = repartirPorAntiguedad(lista, abonado.get(c.id) ?? 0, ahora);
    return [{ id: c.id, nombre: c.nombre, telefono: c.telefono, saldo, tramos, diasMasAntigua: diasMasAntigua ?? 0 }];
  });
  filas.sort((a, b) => b.diasMasAntigua - a.diasMasAntigua || b.saldo - a.saldo);
  const total = filas.reduce((s, f) => s + f.saldo, 0);
  const sum = (k: keyof Tramos) => filas.reduce((s, f) => s + f.tramos[k], 0);
  return { filas, total, tramos: { corriente: sum("corriente"), dias31a60: sum("dias31a60"), mas60: sum("mas60") } };
}
export type Cobranza = Awaited<ReturnType<typeof cobranza>>;
