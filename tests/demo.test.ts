import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { generarDemo } from "../prisma/demo-data";
import { crearUsuario, resetDb } from "./helpers";

const OPC = { productos: 80, proveedores: 6, dias: 25, ventasPorDia: 10, semilla: 7 };

describe("datos de demostración a escala", () => {
  let stats: Awaited<ReturnType<typeof generarDemo>>;

  beforeAll(async () => {
    await resetDb();
    const admin = await crearUsuario("ADMIN");
    stats = await generarDemo(db, { ...OPC, adminId: admin.id, hoy: new Date(2026, 9, 8, 12, 0, 0) });
  }, 120_000);

  it("crea el volumen pedido", async () => {
    expect(await db.product.count()).toBe(OPC.productos);
    expect(await db.supplier.count()).toBe(OPC.proveedores);
    expect(await db.cashSession.count()).toBeGreaterThanOrEqual(OPC.dias - 5); // se descansan algunos domingos
    expect(stats.ventas).toBe(await db.sale.count());
    expect(stats.ventas).toBeGreaterThan(OPC.dias * 4);
    expect(await db.purchase.count()).toBeGreaterThan(3);
  });

  it("el stock de cada producto es exactamente la suma de sus movimientos y nunca es negativo", async () => {
    const movs = await db.inventoryMovement.groupBy({ by: ["productId", "tipo"], _sum: { cantidad: true } });
    const neto = new Map<number, number>();
    for (const m of movs) {
      neto.set(m.productId, (neto.get(m.productId) ?? 0) + (m.tipo === "ENTRADA" ? 1 : -1) * (m._sum.cantidad ?? 0));
    }
    const productos = await db.product.findMany();
    for (const p of productos) {
      expect(p.stockActual, p.nombre).toBe(neto.get(p.id) ?? 0);
      expect(p.stockActual, p.nombre).toBeGreaterThanOrEqual(0);
    }
  });

  it("cada venta cuadra: subtotal, descuento, total, pagos y ganancia", async () => {
    const ventas = await db.sale.findMany({ include: { items: true, pagos: true } });
    expect(ventas.length).toBeGreaterThan(0);
    for (const v of ventas) {
      const sub = v.items.reduce((s, i) => s + i.subtotal, 0);
      const costo = v.items.reduce((s, i) => s + i.costoUnitario * i.cantidad, 0);
      expect(v.subtotal, `venta ${v.nro}`).toBe(sub);
      expect(v.total, `venta ${v.nro}`).toBe(v.subtotal - v.descuento);
      expect(v.pagos.reduce((s, p) => s + p.valor, 0), `venta ${v.nro}`).toBe(v.total);
      expect(v.ganancia, `venta ${v.nro}`).toBe(v.total - costo);
      expect(v.descuento).toBeLessThanOrEqual(v.subtotal);
      for (const i of v.items) expect(i.subtotal).toBe(i.precioUnitario * i.cantidad);
    }
    const nros = ventas.map((v) => v.nro);
    expect(new Set(nros).size).toBe(nros.length);
  });

  it("incluye ventas anuladas y devoluciones parciales, con sus movimientos", async () => {
    const anuladas = await db.sale.count({ where: { estado: "ANULADA" } });
    const conDevolucion = await db.saleItem.count({ where: { cantidadDevuelta: { gt: 0 } } });
    expect(anuladas).toBeGreaterThan(0);
    expect(conDevolucion).toBeGreaterThan(0);
    expect(await db.inventoryMovement.count({ where: { motivo: "ANULACION_VENTA" } })).toBeGreaterThan(0);
    expect(await db.inventoryMovement.count({ where: { motivo: "DEVOLUCION_CLIENTE" } })).toBeGreaterThan(0);
    const items = await db.saleItem.findMany({ where: { cantidadDevuelta: { gt: 0 } } });
    for (const i of items) expect(i.cantidadDevuelta).toBeLessThanOrEqual(i.cantidad);
  });

  it("cada compra cuadra: total, abonos y estado de pago", async () => {
    const compras = await db.purchase.findMany({ include: { items: true, payments: true } });
    for (const c of compras) {
      expect(c.total).toBe(c.items.reduce((s, i) => s + i.subtotal, 0));
      const abonado = c.payments.reduce((s, p) => s + p.valor, 0);
      expect(c.pagado).toBe(abonado);
      expect(abonado).toBeLessThanOrEqual(c.total);
      const esperado = abonado >= c.total ? "PAGADA" : abonado > 0 ? "PARCIAL" : "PENDIENTE";
      expect(c.estadoPago).toBe(esperado);
    }
    expect(compras.some((c) => c.estadoPago !== "PAGADA")).toBe(true); // hay deuda con proveedores
  });

  it("las cajas cerradas cuadran: esperado = inicial + efectivo de ventas + ingresos − egresos − retiros", async () => {
    const sesiones = await db.cashSession.findMany({ where: { estado: "CERRADA" }, include: { entries: true, sales: { include: { pagos: true } } } });
    expect(sesiones.length).toBeGreaterThan(0);
    for (const s of sesiones) {
      const efectivoVentas = s.sales
        .filter((v) => v.estado === "COMPLETADA")
        .flatMap((v) => v.pagos)
        .filter((p) => p.metodo === "EFECTIVO")
        .reduce((a, p) => a + p.valor, 0);
      const mov = s.entries.filter((e) => e.metodoPago === "EFECTIVO");
      const ingresos = mov.filter((e) => e.tipo === "INGRESO").reduce((a, e) => a + e.valor, 0);
      const salidas = mov.filter((e) => e.tipo !== "INGRESO").reduce((a, e) => a + e.valor, 0);
      expect(s.efectivoEsperado, `sesión ${s.id}`).toBe(s.montoInicial + efectivoVentas + ingresos - salidas);
      expect(s.diferencia).toBe((s.efectivoContado ?? 0) - (s.efectivoEsperado ?? 0));
    }
  });

  it("tiene gastos, productos agotados y con stock bajo (para que las alertas tengan qué mostrar)", async () => {
    expect(await db.cashEntry.count({ where: { esGasto: true } })).toBeGreaterThan(0);
    const productos = await db.product.findMany();
    expect(productos.some((p) => p.stockActual === 0)).toBe(true);
    expect(productos.some((p) => p.stockActual > 0 && p.stockActual <= p.stockMinimo)).toBe(true);
  });

  it("es determinista: la misma semilla produce el mismo resultado", async () => {
    const antes = { ventas: await db.sale.count(), total: (await db.sale.aggregate({ _sum: { total: true } }))._sum.total };
    await resetDb();
    const admin = await crearUsuario("ADMIN");
    await generarDemo(db, { ...OPC, adminId: admin.id, hoy: new Date(2026, 9, 8, 12, 0, 0) });
    const despues = { ventas: await db.sale.count(), total: (await db.sale.aggregate({ _sum: { total: true } }))._sum.total };
    expect(despues).toEqual(antes);
  }, 120_000);
});
