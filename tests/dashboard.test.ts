import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resumenDashboard } from "@/modules/dashboard/service";
import { generarDemo } from "../prisma/demo-data";
import { crearUsuario, resetDb } from "./helpers";

const AHORA = new Date(2026, 9, 8, 15, 30, 0); // 8 de octubre de 2026, 3:30 p. m.
const inicioDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

describe("resumen del dashboard", () => {
  let r: Awaited<ReturnType<typeof resumenDashboard>>;
  let ventas: Awaited<ReturnType<typeof traerVentas>>;

  async function traerVentas() {
    return db.sale.findMany({ where: { estado: "COMPLETADA" }, include: { pagos: true, items: true } });
  }

  beforeAll(async () => {
    await resetDb();
    const admin = await crearUsuario("ADMIN");
    await generarDemo(db, { adminId: admin.id, productos: 90, proveedores: 8, dias: 75, ventasPorDia: 14, semilla: 11, hoy: AHORA });
    r = await resumenDashboard(AHORA);
    ventas = await traerVentas();
  }, 120_000);

  it("ventas y ganancia de hoy y del mes coinciden con las filas de la base", () => {
    const hoy = ventas.filter((v) => v.fecha >= inicioDia(AHORA) && v.fecha <= AHORA);
    const mes = ventas.filter((v) => v.fecha >= new Date(2026, 9, 1) && v.fecha <= AHORA);
    const suma = (xs: typeof ventas, k: "total" | "ganancia") => xs.reduce((s, v) => s + v[k], 0);

    expect(r.hoy).toMatchObject({ ventas: hoy.length, total: suma(hoy, "total"), ganancia: suma(hoy, "ganancia") });
    expect(r.mes).toMatchObject({ ventas: mes.length, total: suma(mes, "total"), ganancia: suma(mes, "ganancia") });
    expect(r.mes.ventas).toBeGreaterThan(20);
    expect(r.mes.ticketPromedio).toBe(Math.round(suma(mes, "total") / mes.length));
  });

  it("compara el mes contra el mismo tramo del mes anterior", () => {
    const ini = new Date(2026, 8, 1);
    const fin = new Date(2026, 8, 8, 15, 30, 0);
    const prev = ventas.filter((v) => v.fecha >= ini && v.fecha <= fin).reduce((s, v) => s + v.total, 0);
    expect(r.mesAnterior.total).toBe(prev);
    const esperado = prev > 0 ? Math.round(((r.mes.total - prev) / prev) * 1000) / 10 : null;
    expect(r.mes.variacionPct).toBe(esperado);
  });

  it("gastos del mes, deuda a proveedores y valor del inventario", async () => {
    const gastos = await db.cashEntry.findMany({ where: { esGasto: true, fecha: { gte: new Date(2026, 9, 1), lte: AHORA } } });
    expect(r.gastosMes).toBe(gastos.reduce((s, g) => s + g.valor, 0));

    const compras = await db.purchase.findMany({ where: { estado: "CONFIRMADA" } });
    const deuda = compras.reduce((s, c) => s + (c.total - c.pagado), 0);
    expect(r.deudaProveedores).toEqual({ total: deuda, compras: compras.filter((c) => c.total > c.pagado).length });
    expect(deuda).toBeGreaterThan(0);

    const productos = await db.product.findMany({ where: { activo: true } });
    expect(r.inventario.valorInventario).toBe(productos.reduce((s, p) => s + p.stockActual * p.precioCompra, 0));
    expect(r.inventario.agotados).toBe(productos.filter((p) => p.stockActual <= 0).length);
    expect(r.inventario.bajos).toBe(productos.filter((p) => p.stockActual > 0 && p.stockActual <= p.stockMinimo).length);
  });

  it("serie de 30 días: completa, ordenada y con los totales correctos", () => {
    expect(r.ventasPorDia).toHaveLength(30);
    expect(r.ventasPorDia[29].fecha).toBe("2026-10-08");
    expect(r.ventasPorDia[0].fecha).toBe("2026-09-09");
    const fechas = r.ventasPorDia.map((d) => d.fecha);
    expect([...fechas].sort()).toEqual(fechas);
    const desde = new Date(2026, 8, 9);
    const esperado = ventas.filter((v) => v.fecha >= desde && v.fecha <= AHORA).reduce((s, v) => s + v.total, 0);
    expect(r.ventasPorDia.reduce((s, d) => s + d.total, 0)).toBe(esperado);
    expect(r.ventasPorDia.some((d) => d.total === 0)).toBe(true); // los domingos no se abre
  });

  it("top de productos del mes ordenado por ingresos, con nombres", () => {
    expect(r.topProductos.length).toBeGreaterThan(0);
    expect(r.topProductos.length).toBeLessThanOrEqual(5);
    const ingresos = r.topProductos.map((p) => p.ingresos);
    expect([...ingresos].sort((a, b) => b - a)).toEqual(ingresos);
    expect(r.topProductos[0].nombre.length).toBeGreaterThan(2);
    const mes = ventas.filter((v) => v.fecha >= new Date(2026, 9, 1) && v.fecha <= AHORA);
    const porProducto = new Map<number, number>();
    for (const v of mes) for (const i of v.items) porProducto.set(i.productId, (porProducto.get(i.productId) ?? 0) + i.subtotal);
    expect(r.topProductos[0].ingresos).toBe(Math.max(...porProducto.values()));
  });

  it("métodos de pago del mes suman exactamente lo cobrado en el mes", () => {
    const mes = ventas.filter((v) => v.fecha >= new Date(2026, 9, 1) && v.fecha <= AHORA);
    const cobrado = mes.flatMap((v) => v.pagos).reduce((s, p) => s + p.valor, 0);
    expect(r.metodosPago.reduce((s, m) => s + m.total, 0)).toBe(cobrado);
    expect(cobrado).toBe(r.mes.total);
    expect(r.metodosPago[0].metodo).toBe("EFECTIVO");
  });

  it("con un período elegido, las cifras, la serie, el top y los métodos cubren solo ese rango", async () => {
    const desde = new Date(2026, 9, 5);
    const hasta = new Date(2026, 9, 7, 23, 59, 59, 999);
    const p = await resumenDashboard(AHORA, { desde, hasta });
    const enRango = ventas.filter((v) => v.fecha >= desde && v.fecha <= hasta);
    const suma = (xs: typeof ventas, k: "total" | "ganancia") => xs.reduce((s, v) => s + v[k], 0);

    expect(p.mes).toMatchObject({ ventas: enRango.length, total: suma(enRango, "total"), ganancia: suma(enRango, "ganancia") });
    expect(p.hoy.total).toBe(r.hoy.total); // "hoy" no depende del período
    expect(p.ventasPorDia.map((d) => d.fecha)).toEqual(["2026-10-05", "2026-10-06", "2026-10-07"]);
    expect(p.ventasPorDia.reduce((s, d) => s + d.total, 0)).toBe(suma(enRango, "total"));
    expect(p.metodosPago.reduce((s, m) => s + m.total, 0)).toBe(p.mes.total);
    const gastos = await db.cashEntry.findMany({ where: { esGasto: true, fecha: { gte: desde, lte: hasta } } });
    expect(p.gastosMes).toBe(gastos.reduce((s, g) => s + g.valor, 0));
    const porProducto = new Map<number, number>();
    for (const v of enRango) for (const i of v.items) porProducto.set(i.productId, (porProducto.get(i.productId) ?? 0) + i.subtotal);
    expect(p.topProductos[0].ingresos).toBe(Math.max(...porProducto.values()));
  });

  it("compara el período elegido con el tramo anterior de la misma duración", async () => {
    const desde = new Date(2026, 9, 5);
    const hasta = new Date(2026, 9, 7, 23, 59, 59, 999);
    const p = await resumenDashboard(AHORA, { desde, hasta });
    const ini = new Date(2026, 9, 2);
    const fin = new Date(2026, 9, 4, 23, 59, 59, 999);
    const prev = ventas.filter((v) => v.fecha >= ini && v.fecha <= fin).reduce((s, v) => s + v.total, 0);
    expect(p.mesAnterior.total).toBe(prev);
  });

  it("limita el rango a un año para no devolver series enormes", async () => {
    const p = await resumenDashboard(AHORA, { desde: new Date(2020, 0, 1), hasta: AHORA });
    expect(p.ventasPorDia.length).toBeLessThanOrEqual(366);
    expect(p.ventasPorDia.at(-1)?.fecha).toBe("2026-10-08");
  });

  it("lista productos agotados y con stock bajo para atender primero", () => {
    expect(r.alertas.agotados.length).toBeGreaterThan(0);
    expect(r.alertas.agotados.length).toBeLessThanOrEqual(5);
    for (const p of r.alertas.agotados) expect(p.stockActual).toBeLessThanOrEqual(0);
    expect(r.alertas.bajos.length).toBeGreaterThan(0);
    for (const p of r.alertas.bajos) {
      expect(p.stockActual).toBeGreaterThan(0);
      expect(p.stockActual).toBeLessThanOrEqual(p.stockMinimo);
    }
  });
});

describe("dashboard sin datos", () => {
  it("devuelve ceros y listas vacías, sin dividir por cero", async () => {
    await resetDb();
    const r = await resumenDashboard(AHORA);
    expect(r.hoy).toMatchObject({ ventas: 0, total: 0, ganancia: 0 });
    expect(r.mes).toMatchObject({ ventas: 0, total: 0, ticketPromedio: 0, variacionPct: null });
    expect(r.ventasPorDia).toHaveLength(30);
    expect(r.topProductos).toEqual([]);
    expect(r.metodosPago).toEqual([]);
    expect(r.deudaProveedores).toEqual({ total: 0, compras: 0 });
  });
});
