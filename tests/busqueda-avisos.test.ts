import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as buscarApi } from "@/app/api/search/route";
import { GET as avisosApi } from "@/app/api/notices/route";
import { avisos } from "@/modules/avisos/service";
import { buscarGlobal } from "@/modules/busqueda/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const HOY = new Date(2026, 9, 28, 10, 0, 0);

async function sembrar() {
  const admin = await crearUsuario("ADMIN");
  const cat = await db.category.findFirstOrThrow();
  const prov = await db.supplier.create({ data: { nombre: "Papelera Central", empresa: "Central SAS" } });
  const mk = (nombre: string, extra: object = {}) => db.product.create({ data: { nombre, categoryId: cat.id, precioCompra: 1000, precioVenta: 1800, ...extra } });
  const cuaderno = await mk("Cuaderno cuadriculado Norma", { sku: "CUA-001", barcode: "7701234567890", marca: "Norma", stockActual: 10, stockMinimo: 3 });
  await mk("Lápiz HB", { sku: "LAP-001", stockActual: 0, stockMinimo: 5 });
  await mk("Borrador", { stockActual: 2, stockMinimo: 5 });
  await mk("Cuaderno inactivo", { activo: false });
  const venta = await db.sale.create({ data: { nro: 1234, userId: admin.id, subtotal: 1800, total: 1800, ganancia: 800 } });
  const compra = await db.purchase.create({ data: { supplierId: prov.id, total: 50_000, pagado: 0, userId: admin.id, nroFactura: "FAC-777", fecha: new Date(2026, 8, 1), vencimiento: new Date(2026, 9, 20, 12) } });
  return { admin, prov, cuaderno, venta, compra };
}

describe("búsqueda global", () => {
  beforeEach(resetDb);

  it("encuentra productos por nombre, SKU, código de barras o marca, y omite los inactivos", async () => {
    await sembrar();
    for (const q of ["cuaderno", "CUA-001", "7701234567890", "norma"]) {
      const r = await buscarGlobal(q);
      expect(r.productos.map((p) => p.nombre), q).toEqual(["Cuaderno cuadriculado Norma"]);
    }
  });

  it("encuentra proveedores, ventas por número y compras por factura", async () => {
    const { venta, compra, prov } = await sembrar();
    expect((await buscarGlobal("central")).proveedores.map((p) => p.id)).toEqual([prov.id]);
    expect((await buscarGlobal("1234")).ventas.map((v) => v.id)).toEqual([venta.id]);
    expect((await buscarGlobal("#1234")).ventas.map((v) => v.id)).toEqual([venta.id]);
    expect((await buscarGlobal("fac-777")).compras.map((c) => c.id)).toEqual([compra.id]);
  });

  it("limita resultados y devuelve vacío con una consulta muy corta o sin coincidencias", async () => {
    await sembrar();
    expect(await buscarGlobal("a")).toEqual({ productos: [], proveedores: [], clientes: [], ventas: [], compras: [] });
    expect((await buscarGlobal("zzzz-nada")).productos).toEqual([]);
    const cat = await db.category.findFirstOrThrow();
    for (let i = 0; i < 20; i++) await db.product.create({ data: { nombre: `Resma ${i}`, categoryId: cat.id } });
    expect((await buscarGlobal("resma")).productos.length).toBeLessThanOrEqual(6);
  });

  it("el endpoint exige sesión", async () => {
    const { admin } = await sembrar();
    expect((await buscarApi(peticion("/api/search?q=cuaderno"))).status).toBe(401);
    const res = await buscarApi(peticion("/api/search?q=cuaderno", { cookie: await cookieDe(admin) }));
    expect(res.status).toBe(200);
    expect((await res.json()).productos).toHaveLength(1);
  });
});

describe("avisos", () => {
  beforeEach(resetDb);

  it("avisa de agotados, stock bajo y compras vencidas, con enlace y nivel", async () => {
    await sembrar();
    const a = await avisos(HOY);
    const por = (id: string) => a.items.find((i) => i.id === id)!;
    expect(por("agotados")).toMatchObject({ nivel: "alta", href: "/inventario/productos?stock=AGOTADO" });
    expect(por("agotados").titulo).toMatch(/1 producto agotado/);
    expect(por("bajos").titulo).toMatch(/1 producto con stock bajo/);
    expect(por("vencidas")).toMatchObject({ nivel: "alta", href: "/compras/agenda" });
    expect(por("vencidas").detalle).toMatch(/50\.000/);
    expect(a.pendientes).toBe(a.items.filter((i) => i.nivel !== "info").length);
  });

  it("avisa si no hay caja abierta y si quedó abierta de un día anterior", async () => {
    const { admin } = await sembrar();
    expect((await avisos(HOY)).items.find((i) => i.id === "caja")).toMatchObject({ nivel: "info", href: "/caja" });
    await db.cashSession.create({ data: { userId: admin.id, montoInicial: 0, abiertaEn: new Date(2026, 9, 26, 8) } });
    expect((await avisos(HOY)).items.find((i) => i.id === "caja")).toMatchObject({ nivel: "media", titulo: expect.stringMatching(/anterior/i) });
    await db.cashSession.updateMany({ data: { abiertaEn: new Date(2026, 9, 28, 8) } });
    expect((await avisos(HOY)).items.find((i) => i.id === "caja")).toBeUndefined();
  });

  it("sin problemas no hay avisos pendientes", async () => {
    await resetDb();
    const admin = await crearUsuario("ADMIN");
    await db.cashSession.create({ data: { userId: admin.id, montoInicial: 0, abiertaEn: new Date(2026, 9, 28, 8) } });
    const a = await avisos(HOY);
    expect(a.items).toEqual([]);
    expect(a.pendientes).toBe(0);
  });

  it("el endpoint exige sesión", async () => {
    const { admin } = await sembrar();
    expect((await avisosApi(peticion("/api/notices"))).status).toBe(401);
    const res = await avisosApi(peticion("/api/notices", { cookie: await cookieDe(admin) }));
    expect((await res.json()).items.length).toBeGreaterThan(0);
  });
});

describe("clientes en búsqueda y avisos", () => {
  beforeEach(resetDb);

  it("la búsqueda global encuentra clientes activos por nombre, documento o celular", async () => {
    await db.customer.create({ data: { nombre: "Doña Rosa", documento: "5551234", telefono: "3001112233" } });
    await db.customer.create({ data: { nombre: "Rosario Inactiva", activo: false } });
    for (const q of ["rosa", "5551234", "3001112233"]) {
      expect((await buscarGlobal(q)).clientes.map((c) => c.nombre), q).toEqual(["Doña Rosa"]);
    }
  });

  it("avisa cuánto te deben solo si hay fiados pendientes (aviso informativo)", async () => {
    const admin = await crearUsuario("ADMIN");
    expect((await avisos(HOY)).items.find((i) => i.id === "fiados")).toBeUndefined();
    const c = await db.customer.create({ data: { nombre: "Pedro" } });
    await db.sale.create({ data: { nro: 1, userId: admin.id, subtotal: 8000, total: 8000, ganancia: 3000, customerId: c.id, pagos: { create: [{ metodo: "FIADO", valor: 8000 }] } } });
    await db.customerPayment.create({ data: { customerId: c.id, valor: 3000, metodo: "EFECTIVO", userId: admin.id } });
    const a = await avisos(HOY);
    expect(a.items.find((i) => i.id === "fiados")).toMatchObject({ nivel: "info", href: "/ventas/clientes" });
    expect(a.items.find((i) => i.id === "fiados")!.titulo).toContain("5.000");
  });
});

describe("resumen del día", () => {
  beforeEach(resetDb);

  it("arma el texto con ventas, ganancia, gastos y lo que hay por atender", async () => {
    const { resumenDelDia, textoResumen } = await import("@/modules/avisos/resumen");
    const admin = await crearUsuario("ADMIN");
    const ahora = new Date();
    await db.sale.create({ data: { nro: 1, userId: admin.id, subtotal: 10_000, total: 10_000, ganancia: 4_000, fecha: ahora } });
    await db.sale.create({ data: { nro: 2, userId: admin.id, subtotal: 5_000, total: 5_000, ganancia: 2_000, fecha: ahora, estado: "ANULADA" } });
    await db.cashEntry.create({ data: { tipo: "EGRESO", valor: 1_500, concepto: "Luz", esGasto: true, userId: admin.id, fecha: ahora } });
    const r = await resumenDelDia(ahora);
    expect(r).toMatchObject({ ventas: 1, total: 10_000, ganancia: 4_000, gastos: 1_500 });
    expect(r.texto).toContain("Ventas: $");
    expect(r.texto).toContain("(1 venta)");
    expect(r.texto).toContain("Utilidad del día");
    expect(textoResumen({ nombre: "X", fecha: ahora, ventas: 0, total: 0, ganancia: 0, gastos: 0, pendientes: [] })).toContain("Hoy no hubo ventas.");
  });
});
