import { z } from "zod";
import { db } from "@/lib/db";
import { METODOS_PAGO } from "@/lib/metodos";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";

export const conciliacionSchema = z.object({
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)"),
  hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)"),
});

const DIGITALES = METODOS_PAGO.filter((m) => m !== "EFECTIVO");

/**
 * Lo que el sistema dice que entró y salió por cada medio que NO es efectivo (Nequi, Daviplata, transferencia, tarjeta…),
 * para compararlo con el extracto del banco o de la billetera. El efectivo se cuadra con el cierre de caja.
 */
export async function conciliacion(desde: string, hasta: string) {
  const rango = { gte: inicioDelDia(desde), lte: finDelDia(hasta) };
  const [ventas, abonos, salidas] = await Promise.all([
    db.salePayment.groupBy({ by: ["metodo"], where: { metodo: { in: [...DIGITALES] }, sale: { estado: "COMPLETADA", fecha: rango } }, _sum: { valor: true }, _count: true }),
    db.customerPayment.groupBy({ by: ["metodo"], where: { metodo: { in: [...DIGITALES] }, fecha: rango }, _sum: { valor: true }, _count: true }),
    db.cashEntry.findMany({ where: { metodoPago: { in: [...DIGITALES] }, tipo: "EGRESO", fecha: rango }, select: { metodoPago: true, valor: true, esGasto: true } }),
  ]);
  const filas = DIGITALES.map((metodo) => {
    const v = ventas.find((x) => x.metodo === metodo);
    const a = abonos.find((x) => x.metodo === metodo);
    const s = salidas.filter((x) => x.metodoPago === metodo);
    const cobrosVentas = v?._sum.valor ?? 0;
    const cobrosAbonos = a?._sum.valor ?? 0;
    const gastos = s.filter((x) => x.esGasto).reduce((t, x) => t + x.valor, 0);
    const devoluciones = s.filter((x) => !x.esGasto).reduce((t, x) => t + x.valor, 0);
    return { metodo, movimientos: (v?._count ?? 0) + (a?._count ?? 0), ventas: cobrosVentas, abonos: cobrosAbonos, devoluciones, gastos, neto: cobrosVentas + cobrosAbonos - devoluciones - gastos };
  });
  return { desde, hasta, filas, neto: filas.reduce((t, f) => t + f.neto, 0) };
}
