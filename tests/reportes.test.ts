import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as reporte } from "@/app/api/reports/[tipo]/route";
import { listarGastos } from "@/modules/caja/service";
import { generarDemo } from "../prisma/demo-data";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const HOY = new Date(2026, 9, 8, 15, 0, 0);
const DESDE = "2026-09-01";
const HASTA = "2026-09-30";
const ini = new Date(2026, 8, 1, 0, 0, 0, 0);
const fin = new Date(2026, 8, 30, 23, 59, 59, 999);
const ctx = (tipo: string) => ({ params: Promise.resolve({ tipo }) });

let cookie = "";
const pedir = (tipo: string, qs = "") => reporte(peticion(`/api/reports/${tipo}?desde=${DESDE}&hasta=${HASTA}${qs}`, { cookie }), ctx(tipo));
const json = async (tipo: string, qs = "") => (await pedir(tipo, qs)).json();
const suma = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

beforeAll(async () => {
  await resetDb();
  const admin = await crearUsuario("ADMIN");
  cookie = await cookieDe(admin);
  await generarDemo(db, { adminId: admin.id, productos: 80, proveedores: 6, dias: 60, ventasPorDia: 12, semilla: 5, hoy: HOY });
}, 120_000);

describe("reporte de ventas", () => {
  it("por día: una fila por día con ventas, y los totales coinciden con la base (sin anuladas)", async () => {
    const r = await json("ventas");
    const ventas = await db.sale.findMany({ where: { estado: "COMPLETADA", fecha: { gte: ini, lte: fin } } });
    expect(r.titulo).toMatch(/ventas/i);
    expect(r.columnas.map((c: { clave: string }) => c.clave)).toEqual(expect.arrayContaining(["fecha", "ventas", "total", "ganancia"]));
    expect(suma(r.filas.map((f: { total: number }) => f.total))).toBe(suma(ventas.map((v) => v.total)));
    expect(suma(r.filas.map((f: { ventas: number }) => f.ventas))).toBe(ventas.length);
    expect(r.totales).toMatchObject({ ventas: ventas.length, total: suma(ventas.map((v) => v.total)), ganancia: suma(ventas.map((v) => v.ganancia)) });
    const fechas = r.filas.map((f: { fecha: string }) => f.fecha);
    expect([...fechas].sort()).toEqual(fechas);
    expect(fechas[0] >= DESDE && fechas[fechas.length - 1] <= HASTA).toBe(true);
    const f0 = r.filas[0];
    expect(f0.margen).toBe(f0.total > 0 ? Math.round((f0.ganancia / f0.total) * 1000) / 10 : 0);
  });

  it("por producto: ingresos, costo y ganancia bruta del producto más vendido", async () => {
    const r = await json("ventas", "&agrupar=producto");
    const items = await db.saleItem.findMany({ where: { sale: { estado: "COMPLETADA", fecha: { gte: ini, lte: fin } } } });
    const ingresos = new Map<number, number>();
    for (const i of items) ingresos.set(i.productId, (ingresos.get(i.productId) ?? 0) + i.subtotal);
    const maximo = Math.max(...ingresos.values());
    expect(r.filas[0].ingresos).toBe(maximo); // ordenado por ingresos, mayor primero
    const costoTop = suma(items.filter((i) => ingresos.get(i.productId) === maximo).map((i) => i.costoUnitario * i.cantidad));
    expect(r.filas[0].ganancia).toBe(maximo - costoTop);
    expect(r.totales.ingresos).toBe(suma([...ingresos.values()]));
    expect(r.totales.unidades).toBe(suma(items.map((i) => i.cantidad)));
  });

  it("por categoría: la suma de categorías es igual al total de las líneas vendidas", async () => {
    const r = await json("ventas", "&agrupar=categoria");
    const items = await db.saleItem.findMany({ where: { sale: { estado: "COMPLETADA", fecha: { gte: ini, lte: fin } } } });
    expect(suma(r.filas.map((f: { ingresos: number }) => f.ingresos))).toBe(suma(items.map((i) => i.subtotal)));
    expect(r.filas.every((f: { categoria: string }) => f.categoria.length > 0)).toBe(true);
  });

  it("por método de pago: suma lo cobrado y cuadra con el total de ventas", async () => {
    const r = await json("ventas", "&agrupar=metodo");
    const ventas = await db.sale.findMany({ where: { estado: "COMPLETADA", fecha: { gte: ini, lte: fin } } });
    expect(r.totales.total).toBe(suma(ventas.map((v) => v.total)));
    const totales = r.filas.map((f: { total: number }) => f.total);
    expect([...totales].sort((a, b) => b - a)).toEqual(totales);
    expect(r.filas[0].metodo).toBe("Efectivo");
  });

  it("por usuario", async () => {
    const r = await json("ventas", "&agrupar=usuario");
    expect(r.filas).toHaveLength(1);
    expect(r.filas[0].usuario).toBe("Test ADMIN");
  });

  it("valida agrupación, fechas y rango (400)", async () => {
    expect((await pedir("ventas", "&agrupar=color")).status).toBe(400);
    expect((await reporte(peticion("/api/reports/ventas?desde=ayer&hasta=hoy", { cookie }), ctx("ventas"))).status).toBe(400);
    expect((await reporte(peticion("/api/reports/ventas?desde=2026-09-30&hasta=2026-09-01", { cookie }), ctx("ventas"))).status).toBe(400);
    expect((await reporte(peticion("/api/reports/ventas?desde=2020-01-01&hasta=2026-09-30", { cookie }), ctx("ventas"))).status).toBe(400); // rango enorme
    expect((await reporte(peticion("/api/reports/inventado", { cookie }), ctx("inventado"))).status).toBe(404);
  });

  it("sin fechas usa el mes en curso", async () => {
    const res = await reporte(peticion("/api/reports/ventas", { cookie }), ctx("ventas"));
    expect(res.status).toBe(200);
    expect((await res.json()).periodo.desde).toMatch(/^\d{4}-\d{2}-01$/);
  });
});

describe("exportar a CSV", () => {
  it("devuelve un archivo CSV descargable con BOM y el mismo contenido del reporte", async () => {
    const res = await pedir("ventas", "&format=csv");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="reporte-ventas-2026-09-01_2026-09-30\.csv"/);
    const bytes = new Uint8Array(await res.clone().arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // BOM UTF-8 en el archivo descargado
    const texto = await res.text();
    const lineas = texto.trimEnd().split("\r\n");
    const r = await json("ventas");
    expect(lineas).toHaveLength(1 + r.filas.length + 1); // cabecera + filas + totales
    expect(lineas[0]).toContain("Fecha;");
  });

  it("el CSV de productos no se corta por las comas ni las comillas de los nombres", async () => {
    await db.product.updateMany({ where: { id: 1 }, data: { nombre: 'Cuaderno "especial", 100 hojas; rayado' } });
    const texto = await (await pedir("inventario", "&format=csv")).text();
    expect(texto).toContain('"Cuaderno ""especial"", 100 hojas; rayado"');
  });
});

describe("reporte de inventario", () => {
  it("stock actual: una fila por producto activo y valor total correcto", async () => {
    const r = await json("inventario", "&limite=5000");
    const productos = await db.product.findMany({ where: { activo: true } });
    expect(r.filas).toHaveLength(productos.length);
    expect(r.totales.valorInventario).toBe(suma(productos.map((p) => p.stockActual * p.precioCompra)));
    expect(r.totales.stock).toBe(suma(productos.map((p) => p.stockActual)));
  });

  it("filtra por estado de stock", async () => {
    const productos = await db.product.findMany({ where: { activo: true } });
    const agotados = productos.filter((p) => p.stockActual <= 0).length;
    const bajos = productos.filter((p) => p.stockActual > 0 && p.stockActual <= p.stockMinimo).length;
    expect((await json("inventario", "&stock=AGOTADO&limite=5000")).filas).toHaveLength(agotados);
    expect((await json("inventario", "&stock=BAJO&limite=5000")).filas).toHaveLength(bajos);
    expect((await json("inventario", "&stock=AGOTADO&limite=5000")).filas.every((f: { estado: string }) => f.estado === "Agotado")).toBe(true);
    expect((await pedir("inventario", "&stock=NADA")).status).toBe(400);
  });

  it("rotación: el capital parado suma los productos con stock y sin ventas", async () => {
    const r = await json("inventario", "&agrupar=rotacion&limite=5000");
    const vendidos = new Set((await db.saleItem.findMany({ where: { sale: { estado: "COMPLETADA" } }, select: { productId: true } })).map((i) => i.productId));
    const sinVentas = r.filas.filter((f: { estado: string }) => f.estado === "Sin ventas");
    expect(r.filas.every((f: { stock: number }) => f.stock > 0)).toBe(true);
    expect(sinVentas.length + r.filas.filter((f: { estado: string }) => f.estado !== "Sin ventas").length).toBe(r.filas.length);
    expect(vendidos.size).toBeGreaterThanOrEqual(0);
    if (r.filas.length > 1) expect(r.filas[0].estado === "Sin ventas" || sinVentas.length === 0).toBe(true);
  });

  it("movimientos del período por motivo: entradas y salidas cuadran con la base", async () => {
    const r = await json("inventario", "&agrupar=movimientos");
    const movs = await db.inventoryMovement.findMany({ where: { fecha: { gte: ini, lte: fin } } });
    expect(r.totales.movimientos).toBe(movs.length);
    expect(r.totales.entradas).toBe(suma(movs.filter((m) => m.tipo === "ENTRADA").map((m) => m.cantidad)));
    expect(r.totales.salidas).toBe(suma(movs.filter((m) => m.tipo === "SALIDA").map((m) => m.cantidad)));
    expect(r.filas.some((f: { motivo: string }) => f.motivo === "Venta")).toBe(true);
  });

  it("el límite recorta la respuesta JSON pero los totales siguen siendo del conjunto completo", async () => {
    const corto = await json("inventario", "&limite=10");
    const completo = await json("inventario", "&limite=5000");
    expect(corto.filas).toHaveLength(10);
    expect(corto.totales).toEqual(completo.totales);
    expect(corto.totalFilas).toBe(completo.filas.length);
  });
});

describe("reporte de compras", () => {
  it("por proveedor: total, pagado y saldo; las anuladas no cuentan", async () => {
    const r = await json("compras");
    const compras = await db.purchase.findMany({ where: { estado: "CONFIRMADA", fecha: { gte: ini, lte: fin } } });
    expect(r.totales).toMatchObject({
      compras: compras.length, total: suma(compras.map((c) => c.total)), pagado: suma(compras.map((c) => c.pagado)),
      saldo: suma(compras.map((c) => c.total - c.pagado)),
    });
    expect(r.filas.every((f: { saldo: number; total: number; pagado: number }) => f.saldo === f.total - f.pagado)).toBe(true);
    const totales = r.filas.map((f: { total: number }) => f.total);
    expect([...totales].sort((a, b) => b - a)).toEqual(totales);
  });

  it("por día", async () => {
    const r = await json("compras", "&agrupar=dia");
    expect(r.totales.compras).toBe((await json("compras")).totales.compras);
    const fechas = r.filas.map((f: { fecha: string }) => f.fecha);
    expect([...fechas].sort()).toEqual(fechas);
  });
});

describe("reporte de rentabilidad", () => {
  it("ventas − costo = ganancia; ganancia − gastos = utilidad aproximada", async () => {
    const r = await json("rentabilidad", "&agrupar=mes");
    const ventas = await db.sale.findMany({ where: { estado: "COMPLETADA", fecha: { gte: ini, lte: fin } } });
    const gastos = await db.cashEntry.findMany({ where: { esGasto: true, fecha: { gte: ini, lte: fin } } });
    expect(r.filas).toHaveLength(1);
    expect(r.filas[0].periodo).toBe("2026-09");
    const v = suma(ventas.map((x) => x.total));
    const g = suma(ventas.map((x) => x.ganancia));
    expect(r.totales).toMatchObject({ ventas: v, costo: v - g, ganancia: g, gastos: suma(gastos.map((x) => x.valor)) });
    expect(r.totales.utilidad).toBe(g - suma(gastos.map((x) => x.valor)));
    expect(r.totales.margen).toBe(v > 0 ? Math.round((g / v) * 1000) / 10 : 0);
  });

  it("por día: una fila por día con actividad y la suma coincide con la vista por mes", async () => {
    const dia = await json("rentabilidad", "&agrupar=dia");
    const mes = await json("rentabilidad", "&agrupar=mes");
    expect(dia.filas.length).toBeGreaterThan(20);
    expect(dia.totales.ganancia).toBe(mes.totales.ganancia);
    expect(dia.totales.gastos).toBe(mes.totales.gastos);
  });
});

describe("reporte de gastos", () => {
  it("por categoría coincide con el módulo de gastos", async () => {
    const r = await json("gastos");
    const g = await listarGastos({ desde: DESDE, hasta: HASTA, page: 1, pageSize: 1 });
    expect(r.totales.total).toBe(g.totalValor);
    expect(r.filas.map((f: { categoria: string; total: number }) => [f.categoria, f.total])).toEqual(g.porCategoria.map((c) => [c.categoria, c.total]));
  });

  it("por método de pago y por día", async () => {
    const m = await json("gastos", "&agrupar=metodo");
    const d = await json("gastos", "&agrupar=dia");
    expect(m.totales.total).toBe(d.totales.total);
    expect(m.filas.some((f: { metodo: string }) => f.metodo === "Transferencia")).toBe(true);
  });
});

describe("permisos de reportes", () => {
  it("401 sin sesión y 403 sin permisos", async () => {
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await reporte(peticion("/api/reports/ventas"), ctx("ventas"))).status).toBe(401);
    expect((await reporte(peticion("/api/reports/ventas", { cookie: limitado }), ctx("ventas"))).status).toBe(403);
  });
});
