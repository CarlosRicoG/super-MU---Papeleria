import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { informeEjecutivo } from "@/modules/reportes/informe";
import { generarDemo } from "../prisma/demo-data";
import { crearUsuario, resetDb } from "./helpers";

const AHORA = new Date(2026, 9, 28, 15, 30, 0);
const DESDE = new Date(2026, 9, 1);
const HASTA = AHORA; // el informe recorta el período a "ahora"

describe("informe ejecutivo", () => {
  let inf: Awaited<ReturnType<typeof informeEjecutivo>>;
  let ventas: Awaited<ReturnType<typeof traer>>;
  const traer = () => db.sale.findMany({ where: { estado: "COMPLETADA", fecha: { gte: DESDE, lte: HASTA } }, include: { items: { include: { product: true } } } });

  beforeAll(async () => {
    await resetDb();
    const admin = await crearUsuario("ADMIN");
    await generarDemo(db, { adminId: admin.id, productos: 90, proveedores: 8, dias: 90, ventasPorDia: 14, semilla: 5, hoy: AHORA });
    inf = await informeEjecutivo({ desde: "2026-10-01", hasta: "2026-10-28" }, AHORA);
    ventas = await traer();
  }, 120_000);

  it("resume el período: ventas, ganancia, ticket, anuladas y comparación con el período anterior", async () => {
    const total = ventas.reduce((s, v) => s + v.total, 0);
    expect(inf.periodo).toEqual({ desde: "2026-10-01", hasta: "2026-10-28" });
    expect(inf.resumen).toMatchObject({ ventas: ventas.length, total, ganancia: ventas.reduce((s, v) => s + v.ganancia, 0) });
    expect(inf.resumen.ticketPromedio).toBe(Math.round(total / ventas.length));
    const anuladas = await db.sale.count({ where: { estado: "ANULADA", fecha: { gte: DESDE, lte: HASTA } } });
    expect(inf.resumen.anuladas).toBe(anuladas);
    expect(inf.anterior.total).toBeGreaterThan(0);
    expect(inf.resumen.utilidad).toBe(inf.resumen.ganancia - inf.resumen.gastos);
  });

  it("ventas por categoría suman lo vendido por línea y vienen de mayor a menor", () => {
    const lineas = ventas.flatMap((v) => v.items).reduce((s, i) => s + i.subtotal, 0);
    expect(inf.categorias.reduce((s, c) => s + c.total, 0)).toBe(lineas);
    const totales = inf.categorias.map((c) => c.total);
    expect([...totales].sort((a, b) => b - a)).toEqual(totales);
    expect(inf.categorias[0].categoria.length).toBeGreaterThan(1);
  });

  it("gastos por categoría suman los gastos del período", () => {
    expect(inf.gastosPorCategoria.reduce((s, g) => s + g.total, 0)).toBe(inf.resumen.gastos);
    expect(inf.resumen.gastos).toBeGreaterThan(0);
  });

  it("días de la semana (lun→dom) y horas cuadran con el total vendido", () => {
    expect(inf.diasSemana.map((d) => d.dia)).toEqual(["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]);
    const total = ventas.reduce((s, v) => s + v.total, 0);
    expect(inf.diasSemana.reduce((s, d) => s + d.total, 0)).toBe(total);
    expect(inf.diasSemana.reduce((s, d) => s + d.ventas, 0)).toBe(ventas.length);
    expect(inf.horas.reduce((s, h) => s + h.total, 0)).toBe(total);
    expect(inf.horas.every((h) => h.hora >= 0 && h.hora <= 23)).toBe(true);
    const mejor = [...inf.horas].sort((a, b) => b.total - a.total)[0];
    expect(inf.horaPico).toBe(mejor.hora);
  });

  it("incluye top de productos, métodos de pago, serie diaria, inventario y deuda", () => {
    expect(inf.topProductos.length).toBeGreaterThan(0);
    expect(inf.metodosPago.reduce((s, m) => s + m.total, 0)).toBe(inf.resumen.total);
    expect(inf.ventasPorDia).toHaveLength(28);
    expect(inf.inventario.valorInventario).toBeGreaterThan(0);
    expect(inf.deudaProveedores.total).toBeGreaterThanOrEqual(0);
  });

  it("un período sin ventas devuelve ceros sin romperse", async () => {
    const vacio = await informeEjecutivo({ desde: "2026-01-01", hasta: "2026-01-05" }, AHORA);
    expect(vacio.resumen).toMatchObject({ ventas: 0, total: 0, ganancia: 0, ticketPromedio: 0 });
    expect(vacio.categorias).toEqual([]);
    expect(vacio.horas).toEqual([]);
    expect(vacio.horaPico).toBeNull();
    expect(vacio.diasSemana).toHaveLength(7);
  });
});
