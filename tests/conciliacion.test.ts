import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as conciliar } from "@/app/api/cash/reconciliation/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

describe("conciliación de pagos digitales", () => {
  beforeEach(resetDb);

  it("suma por medio lo cobrado en ventas y abonos y resta devoluciones y gastos; ignora efectivo, fiado y anuladas", async () => {
    const admin = await crearUsuario("ADMIN");
    const cookie = await cookieDe(admin);
    const hoy = new Date();
    const venta = (nro: number, estado: string, pagos: { metodo: string; valor: number }[]) =>
      db.sale.create({ data: { nro, userId: admin.id, subtotal: 1, total: 1, ganancia: 0, estado, fecha: hoy, pagos: { create: pagos } } });
    await venta(1, "COMPLETADA", [{ metodo: "NEQUI", valor: 10_000 }, { metodo: "EFECTIVO", valor: 5_000 }]);
    await venta(2, "COMPLETADA", [{ metodo: "NEQUI", valor: 2_000 }, { metodo: "FIADO", valor: 9_000 }]);
    await venta(3, "ANULADA", [{ metodo: "NEQUI", valor: 50_000 }]);
    await venta(4, "COMPLETADA", [{ metodo: "TARJETA", valor: 7_000 }]);
    const c = await db.customer.create({ data: { nombre: "Rosa" } });
    await db.customerPayment.create({ data: { customerId: c.id, valor: 3_000, metodo: "NEQUI", userId: admin.id, fecha: hoy } });
    await db.customerPayment.create({ data: { customerId: c.id, valor: 500, metodo: "DEVOLUCION", userId: admin.id, fecha: hoy } });
    await db.cashEntry.create({ data: { tipo: "EGRESO", valor: 1_000, concepto: "Devolución venta #1", categoria: "Devoluciones", esGasto: false, metodoPago: "NEQUI", userId: admin.id, fecha: hoy } });
    await db.cashEntry.create({ data: { tipo: "EGRESO", valor: 4_000, concepto: "Internet", esGasto: true, metodoPago: "TRANSFERENCIA", userId: admin.id, fecha: hoy } });

    const d = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    const r = await (await conciliar(peticion(`/api/cash/reconciliation?desde=${d}&hasta=${d}`, { cookie }))).json();
    const fila = (m: string) => r.filas.find((f: { metodo: string }) => f.metodo === m);
    expect(fila("NEQUI")).toMatchObject({ ventas: 12_000, abonos: 3_000, devoluciones: 1_000, gastos: 0, neto: 14_000, movimientos: 3 });
    expect(fila("TARJETA")).toMatchObject({ ventas: 7_000, neto: 7_000 });
    expect(fila("TRANSFERENCIA")).toMatchObject({ gastos: 4_000, neto: -4_000 });
    expect(r.filas.some((f: { metodo: string }) => f.metodo === "EFECTIVO")).toBe(false);
    expect(r.neto).toBe(14_000 + 7_000 - 4_000);
  });

  it("valida las fechas y exige permiso", async () => {
    const admin = await crearUsuario("ADMIN");
    const cookie = await cookieDe(admin);
    expect((await conciliar(peticion("/api/cash/reconciliation?desde=hoy&hasta=2026-01-01", { cookie }))).status).toBe(400);
    expect((await conciliar(peticion("/api/cash/reconciliation?desde=2026-01-01&hasta=2026-01-02"))).status).toBe(401);
    const limitado = await crearUsuario("LIMITADO");
    expect((await conciliar(peticion("/api/cash/reconciliation?desde=2026-01-01&hasta=2026-01-02", { cookie: await cookieDe(limitado) }))).status).toBe(403);
  });
});
