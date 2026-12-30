import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { cobranza, repartirPorAntiguedad } from "@/modules/clientes/cobranza";
import { crearUsuario, resetDb } from "./helpers";

const ahora = new Date("2026-06-30T12:00:00");
const haceDias = (n: number) => new Date(ahora.getTime() - n * 86_400_000);

describe("repartirPorAntiguedad", () => {
  it("los abonos pagan primero lo más viejo", () => {
    const r = repartirPorAntiguedad([{ fecha: haceDias(70), valor: 10_000 }, { fecha: haceDias(40), valor: 20_000 }, { fecha: haceDias(5), valor: 30_000 }], 15_000, ahora);
    expect(r.tramos).toEqual({ mas60: 0, dias31a60: 15_000, corriente: 30_000 });
    expect(r.diasMasAntigua).toBe(40);
  });
  it("sin abonos conserva cada tramo y no inventa deuda si abonó de más", () => {
    expect(repartirPorAntiguedad([{ fecha: haceDias(61), valor: 5000 }], 0, ahora).tramos.mas60).toBe(5000);
    expect(repartirPorAntiguedad([{ fecha: haceDias(3), valor: 5000 }], 9000, ahora)).toEqual({ tramos: { corriente: 0, dias31a60: 0, mas60: 0 }, diasMasAntigua: null });
  });
});

describe("cobranza", () => {
  beforeEach(resetDb);
  it("lista solo a quien debe, del más antiguo al más reciente, y ignora ventas anuladas", async () => {
    const u = await crearUsuario("ADMIN");
    const viejo = await db.customer.create({ data: { nombre: "Viejo" } });
    const nuevo = await db.customer.create({ data: { nombre: "Nuevo" } });
    const pagado = await db.customer.create({ data: { nombre: "Pagado" } });
    let nro = 1;
    const fiar = async (customerId: number, valor: number, dias: number, estado = "COMPLETADA") =>
      db.sale.create({ data: { nro: nro++, fecha: haceDias(dias), userId: u.id, subtotal: valor, total: valor, ganancia: 0, estado, customerId, pagos: { create: { metodo: "FIADO", valor } } } });
    await fiar(viejo.id, 10_000, 75);
    await fiar(nuevo.id, 4_000, 2);
    await fiar(pagado.id, 6_000, 20);
    await fiar(nuevo.id, 99_000, 1, "ANULADA");
    await db.customerPayment.create({ data: { customerId: pagado.id, valor: 6_000, metodo: "EFECTIVO", userId: u.id } });
    const r = await cobranza(ahora);
    expect(r.filas.map((f) => f.nombre)).toEqual(["Viejo", "Nuevo"]);
    expect(r.total).toBe(14_000);
    expect(r.tramos).toEqual({ corriente: 4_000, dias31a60: 0, mas60: 10_000 });
  });
});
