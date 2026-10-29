import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as lookup } from "@/app/api/products/lookup/route";
import { GET as popular } from "@/app/api/products/popular/route";
import { GET as detalle } from "@/app/api/sales/[id]/route";
import { POST as devolver } from "@/app/api/sales/[id]/returns/route";
import { POST as anular } from "@/app/api/sales/[id]/void/route";
import { GET as listar, POST as vender } from "@/app/api/sales/route";
import { abrirCaja, cajaActual, cerrarCaja } from "@/modules/caja/service";
import { registrarMovimiento } from "@/modules/inventario/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto(conCaja = true) {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  if (conCaja) await abrirCaja(admin.id, 100_000);
  const producto = (nombre: string, stock: number, extra: object = {}) =>
    db.product.create({ data: { nombre, categoryId: cat.id, precioCompra: 1000, precioVenta: 2500, ...extra } }).then(async (p) => {
      if (stock > 0) await db.$transaction((tx) => registrarMovimiento(tx, { productId: p.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: stock, userId: admin.id }));
      return db.product.findUniqueOrThrow({ where: { id: p.id } });
    });
  const venta = (body: object) => vender(peticion("/api/sales", { method: "POST", cookie, body }));
  const stockDe = async (id: number) => (await db.product.findUniqueOrThrow({ where: { id } })).stockActual;
  const esperado = async () => (await cajaActual(admin.id)).resumen?.efectivoEsperado ?? 0;
  const anularla = (id: number, body: object = { motivo: "Cliente se arrepintió" }) => anular(peticion(`/api/sales/${id}/void`, { method: "POST", cookie, body }), ctx(id));
  const devolverla = (id: number, body: object) => devolver(peticion(`/api/sales/${id}/returns`, { method: "POST", cookie, body }), ctx(id));
  return { admin, cookie, producto, venta, stockDe, esperado, anularla, devolverla };
}

describe("crear venta", () => {
  beforeEach(resetDb);

  it("un reintento con la misma clave devuelve la misma venta sin duplicarla", async () => {
    const { producto, venta, stockDe } = await contexto();
    const a = await producto("Cuaderno", 10);
    const body = { items: [{ productId: a.id, cantidad: 2 }], descuento: 0, pagos: [{ metodo: "EFECTIVO", valor: 5000 }], clave: "clave-unica-123" };
    const primera = await (await venta(body)).json();
    const segunda = await (await venta(body)).json();
    expect(segunda.sale.id).toBe(primera.sale.id);
    expect(await db.sale.count()).toBe(1);
    expect(await stockDe(a.id)).toBe(8);
  });

  it("calcula en el servidor, baja el stock y congela costo y ganancia", async () => {
    const { admin, producto, venta, stockDe } = await contexto();
    const a = await producto("Cuaderno", 10, { precioCompra: 3000, precioVenta: 4500 });
    const b = await producto("Lápiz", 50, { precioCompra: 400, precioVenta: 900 });
    const res = await venta({
      items: [{ productId: a.id, cantidad: 2 }, { productId: b.id, cantidad: 5 }],
      pagos: [{ metodo: "EFECTIVO", valor: 13_500 }],
    });
    expect(res.status).toBe(201);
    const { sale } = await res.json();
    expect(sale).toMatchObject({ nro: 1, subtotal: 2 * 4500 + 5 * 900, descuento: 0, total: 13_500, ganancia: 13_500 - (2 * 3000 + 5 * 400), estado: "COMPLETADA", userId: admin.id });
    expect(sale.items.find((i: { productId: number }) => i.productId === a.id)).toMatchObject({ cantidad: 2, precioUnitario: 4500, costoUnitario: 3000, subtotal: 9000 });
    expect(await stockDe(a.id)).toBe(8);
    expect(await stockDe(b.id)).toBe(45);
    const movs = await db.inventoryMovement.findMany({ where: { motivo: "VENTA" } });
    expect(movs).toHaveLength(2);
    expect(movs[0]).toMatchObject({ tipo: "SALIDA", refTipo: "Sale", refId: sale.id });
    expect(await db.auditLog.count({ where: { accion: "VENTA_CREADA", entidadId: sale.id } })).toBe(1);
    expect(sale.cashSessionId).not.toBeNull();
  });

  it("los números de venta son consecutivos", async () => {
    const { producto, venta } = await contexto();
    const p = await producto("Lápiz", 20);
    const n = [];
    for (let i = 0; i < 3; i++) n.push((await (await venta({ items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "EFECTIVO", valor: 2500 }] })).json()).sale.nro);
    expect(n).toEqual([1, 2, 3]);
  });

  it("aplica descuento y acepta pagos divididos que suman el total", async () => {
    const { producto, venta, esperado } = await contexto();
    const p = await producto("Cuaderno", 10, { precioCompra: 1000, precioVenta: 5000 });
    const res = await venta({
      items: [{ productId: p.id, cantidad: 2 }], descuento: 1_000,
      pagos: [{ metodo: "EFECTIVO", valor: 4_000 }, { metodo: "NEQUI", valor: 5_000 }],
    });
    expect(res.status).toBe(201);
    const { sale } = await res.json();
    expect(sale).toMatchObject({ subtotal: 10_000, descuento: 1_000, total: 9_000, ganancia: 9_000 - 2_000 });
    expect(sale.pagos).toHaveLength(2);
    expect(await esperado()).toBe(100_000 + 4_000); // solo el efectivo entra al cajón
  });

  it("rechaza pagos que no suman, descuento excesivo y total en cero (400)", async () => {
    const { producto, venta, stockDe } = await contexto();
    const p = await producto("Cuaderno", 10);
    const item = [{ productId: p.id, cantidad: 2 }]; // 5.000
    expect((await venta({ items: item, pagos: [{ metodo: "EFECTIVO", valor: 4_999 }] })).status).toBe(400);
    expect((await venta({ items: item, pagos: [{ metodo: "EFECTIVO", valor: 5_001 }] })).status).toBe(400);
    expect((await venta({ items: item, descuento: 5_001, pagos: [{ metodo: "EFECTIVO", valor: 1 }] })).status).toBe(400);
    expect((await venta({ items: item, descuento: 5_000, pagos: [{ metodo: "EFECTIVO", valor: 1 }] })).status).toBe(400);
    expect((await venta({ items: item, pagos: [] })).status).toBe(400);
    expect(await stockDe(p.id)).toBe(10);
    expect(await db.sale.count()).toBe(0);
  });

  it("no vende sin caja abierta (409) y no cambia nada", async () => {
    const { producto, venta, stockDe } = await contexto(false);
    const p = await producto("Cuaderno", 10);
    const res = await venta({ items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "EFECTIVO", valor: 2500 }] });
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/caja/i);
    expect(await stockDe(p.id)).toBe(10);
  });

  it("sin stock suficiente da 409 y es todo o nada (no descuenta los otros productos)", async () => {
    const { producto, venta, stockDe } = await contexto();
    const a = await producto("Con stock", 10);
    const b = await producto("Casi agotado", 2);
    const res = await venta({ items: [{ productId: a.id, cantidad: 3 }, { productId: b.id, cantidad: 5 }], pagos: [{ metodo: "EFECTIVO", valor: 20_000 }] });
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/Casi agotado/);
    expect(await stockDe(a.id)).toBe(10);
    expect(await stockDe(b.id)).toBe(2);
    expect(await db.sale.count()).toBe(0);
    expect(await db.inventoryMovement.count({ where: { motivo: "VENTA" } })).toBe(0);
  });

  it("rechaza productos repetidos, cantidades inválidas, inactivos, insumos e inexistentes", async () => {
    const { producto, venta } = await contexto();
    const p = await producto("Cuaderno", 10);
    const inactivo = await producto("Descontinuado", 10, { activo: false });
    const insumo = await producto("Tóner", 10, { tipo: "INSUMO" });
    const pago = [{ metodo: "EFECTIVO", valor: 2500 }];
    const casos: Array<[string, object]> = [
      ["repetido", { items: [{ productId: p.id, cantidad: 1 }, { productId: p.id, cantidad: 1 }], pagos: pago }],
      ["cantidad 0", { items: [{ productId: p.id, cantidad: 0 }], pagos: pago }],
      ["cantidad decimal", { items: [{ productId: p.id, cantidad: 1.5 }], pagos: pago }],
      ["sin items", { items: [], pagos: pago }],
      ["inactivo", { items: [{ productId: inactivo.id, cantidad: 1 }], pagos: pago }],
      ["insumo", { items: [{ productId: insumo.id, cantidad: 1 }], pagos: pago }],
      ["inexistente", { items: [{ productId: 99999, cantidad: 1 }], pagos: pago }],
      ["método inválido", { items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "TRUEQUE", valor: 2500 }] }],
      ["pago en cero", { items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "EFECTIVO", valor: 0 }] }],
    ];
    for (const [nombre, body] of casos) expect((await venta(body)).status, nombre).toBe(400);
  });

  it("si el precio de compra cambia después, la venta vieja conserva su costo", async () => {
    const { producto, venta } = await contexto();
    const p = await producto("Cuaderno", 10, { precioCompra: 1000, precioVenta: 3000 });
    const { sale } = await (await venta({ items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "EFECTIVO", valor: 3000 }] })).json();
    await db.product.update({ where: { id: p.id }, data: { precioCompra: 2500, precioVenta: 4000 } });
    const guardada = await db.sale.findUniqueOrThrow({ where: { id: sale.id }, include: { items: true } });
    expect(guardada.ganancia).toBe(2000);
    expect(guardada.items[0]).toMatchObject({ costoUnitario: 1000, precioUnitario: 3000 });
  });
});

describe("historial y detalle de ventas", () => {
  beforeEach(resetDb);

  it("filtra por fecha, estado, método y número; pagina; suma lo vendido", async () => {
    const { cookie, producto, venta, anularla } = await contexto();
    const p = await producto("Cuaderno", 50);
    const unidad = { items: [{ productId: p.id, cantidad: 1 }] };
    const v1 = (await (await venta({ ...unidad, pagos: [{ metodo: "EFECTIVO", valor: 2500 }] })).json()).sale;
    const v2 = (await (await venta({ ...unidad, pagos: [{ metodo: "NEQUI", valor: 2500 }] })).json()).sale;
    const v3 = (await (await venta({ items: [{ productId: p.id, cantidad: 2 }], pagos: [{ metodo: "TARJETA", valor: 5000 }] })).json()).sale;
    await anularla(v3.id);
    await db.sale.update({ where: { id: v1.id }, data: { fecha: new Date(2026, 0, 15, 10, 0) } });

    const lista = async (qs = "") => (await (await listar(peticion(`/api/sales${qs}`, { cookie }))).json());
    const todas = await lista();
    expect(todas.total).toBe(3);
    expect(todas.totalVendido).toBe(2500 + 2500); // la anulada no suma
    expect(todas.items[0].nro).toBeGreaterThan(todas.items[2].nro); // más recientes primero (v1 quedó en enero)
    expect((await lista("?estado=ANULADA")).items.map((x: { id: number }) => x.id)).toEqual([v3.id]);
    expect((await lista("?metodo=NEQUI")).items.map((x: { id: number }) => x.id)).toEqual([v2.id]);
    expect((await lista("?desde=2026-01-01&hasta=2026-01-31")).items.map((x: { id: number }) => x.id)).toEqual([v1.id]);
    expect((await lista(`?q=${v2.nro}`)).items.map((x: { id: number }) => x.id)).toEqual([v2.id]);
    const pag = await lista("?pageSize=2&page=2");
    expect(pag).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(pag.items).toHaveLength(1);
    expect((await listar(peticion("/api/sales?estado=OTRA", { cookie }))).status).toBe(400);
  });

  it("el detalle trae líneas, pagos y vendedor; 400 con id inválido y 404 si no existe", async () => {
    const { cookie, producto, venta } = await contexto();
    const p = await producto("Cuaderno", 5);
    const { sale } = await (await venta({ items: [{ productId: p.id, cantidad: 2 }], pagos: [{ metodo: "EFECTIVO", valor: 5000 }] })).json();
    const d = await (await detalle(peticion(`/api/sales/${sale.id}`, { cookie }), ctx(sale.id))).json();
    expect(d.sale).toMatchObject({ nro: sale.nro, user: { nombre: "Test ADMIN" }, cashSession: { estado: "ABIERTA" } });
    expect(d.sale.items[0].product.nombre).toBe("Cuaderno");
    expect((await detalle(peticion("/api/sales/99999", { cookie }), ctx(99999))).status).toBe(404);
    expect((await detalle(peticion("/api/sales/abc", { cookie }), ctx("abc"))).status).toBe(400);
  });

  it("401 sin sesión y 403 sin permisos", async () => {
    await contexto();
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await listar(peticion("/api/sales"))).status).toBe(401);
    expect((await listar(peticion("/api/sales", { cookie: limitado }))).status).toBe(403);
    expect((await vender(peticion("/api/sales", { method: "POST", cookie: limitado, body: {} }))).status).toBe(403);
  });
});

describe("anular venta", () => {
  beforeEach(resetDb);

  it("repone el stock, marca la venta anulada y la saca del efectivo de la caja", async () => {
    const { producto, venta, anularla, stockDe, esperado } = await contexto();
    const p = await producto("Cuaderno", 10);
    const { sale } = await (await venta({ items: [{ productId: p.id, cantidad: 4 }], pagos: [{ metodo: "EFECTIVO", valor: 10_000 }] })).json();
    expect(await stockDe(p.id)).toBe(6);
    expect(await esperado()).toBe(110_000);

    const res = await anularla(sale.id, { motivo: "Se equivocó de producto" });
    expect(res.status).toBe(200);
    expect((await res.json()).sale.estado).toBe("ANULADA");
    expect(await stockDe(p.id)).toBe(10);
    expect(await esperado()).toBe(100_000);
    expect(await db.inventoryMovement.count({ where: { motivo: "ANULACION_VENTA", tipo: "ENTRADA", cantidad: 4 } })).toBe(1);
    expect(await db.auditLog.count({ where: { accion: "VENTA_ANULADA", entidadId: sale.id } })).toBe(1);
    expect((await anularla(sale.id)).status).toBe(409);
  });

  it("exige motivo; y no se anula si ya hubo devoluciones o si la caja de esa venta ya cerró", async () => {
    const { admin, producto, venta, anularla, devolverla } = await contexto();
    const p = await producto("Cuaderno", 10);
    const a = (await (await venta({ items: [{ productId: p.id, cantidad: 2 }], pagos: [{ metodo: "NEQUI", valor: 5000 }] })).json()).sale;
    expect((await anularla(a.id, { motivo: "" })).status).toBe(400);
    await devolverla(a.id, { items: [{ saleItemId: a.items[0].id, cantidad: 1 }], motivo: "Defecto", reintegraStock: true });
    expect((await anularla(a.id)).status).toBe(409);

    const b = (await (await venta({ items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "EFECTIVO", valor: 2500 }] })).json()).sale;
    await cerrarCaja(admin.id, 102_500);
    const res = await anularla(b.id);
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/caja/i);
  });
});

describe("devoluciones", () => {
  beforeEach(resetDb);

  it("devuelve parte de la venta: repone stock, marca lo devuelto y saca el efectivo de la caja", async () => {
    const { producto, venta, devolverla, stockDe, esperado } = await contexto();
    const p = await producto("Cuaderno", 10, { precioVenta: 4000 });
    const { sale } = await (await venta({ items: [{ productId: p.id, cantidad: 3 }], pagos: [{ metodo: "EFECTIVO", valor: 12_000 }] })).json();
    expect(await esperado()).toBe(112_000);

    const res = await devolverla(sale.id, { items: [{ saleItemId: sale.items[0].id, cantidad: 2 }], motivo: "Salieron defectuosos", reintegraStock: true });
    expect(res.status).toBe(201);
    expect((await res.json()).sale.items[0].cantidadDevuelta).toBe(2);
    expect(await stockDe(p.id)).toBe(9); // 10 - 3 + 2
    expect(await esperado()).toBe(112_000 - 8_000);
    expect(await db.inventoryMovement.count({ where: { motivo: "DEVOLUCION_CLIENTE", cantidad: 2 } })).toBe(1);
    const egreso = await db.cashEntry.findFirstOrThrow({ where: { categoria: "Devoluciones" } });
    expect(egreso).toMatchObject({ tipo: "EGRESO", valor: 8_000, metodoPago: "EFECTIVO", esGasto: false });
    expect(await db.auditLog.count({ where: { accion: "DEVOLUCION_REGISTRADA", entidadId: sale.id } })).toBe(1);
  });

  it("descuenta proporcionalmente el descuento de la venta al devolver dinero", async () => {
    const { producto, venta, devolverla, esperado } = await contexto();
    const p = await producto("Cuaderno", 10, { precioVenta: 5000 });
    // 2 x 5.000 = 10.000 con 2.000 de descuento -> se pagó 8.000
    const { sale } = await (await venta({ items: [{ productId: p.id, cantidad: 2 }], descuento: 2_000, pagos: [{ metodo: "EFECTIVO", valor: 8_000 }] })).json();
    await devolverla(sale.id, { items: [{ saleItemId: sale.items[0].id, cantidad: 1 }], motivo: "No lo quiso", reintegraStock: true });
    expect(await esperado()).toBe(108_000 - 4_000); // devuelve la mitad de lo pagado
  });

  it("sin reintegro el stock no vuelve (producto dañado)", async () => {
    const { producto, venta, devolverla, stockDe } = await contexto();
    const p = await producto("Cuaderno", 10);
    const { sale } = await (await venta({ items: [{ productId: p.id, cantidad: 2 }], pagos: [{ metodo: "EFECTIVO", valor: 5000 }] })).json();
    await devolverla(sale.id, { items: [{ saleItemId: sale.items[0].id, cantidad: 1 }], motivo: "Llegó roto", reintegraStock: false });
    expect(await stockDe(p.id)).toBe(8);
    expect(await db.inventoryMovement.count({ where: { motivo: "DEVOLUCION_CLIENTE" } })).toBe(0);
  });

  it("no deja devolver más de lo vendido, contando devoluciones anteriores (409)", async () => {
    const { producto, venta, devolverla, stockDe } = await contexto();
    const p = await producto("Cuaderno", 10);
    const { sale } = await (await venta({ items: [{ productId: p.id, cantidad: 3 }], pagos: [{ metodo: "EFECTIVO", valor: 7500 }] })).json();
    const linea = sale.items[0].id;
    expect((await devolverla(sale.id, { items: [{ saleItemId: linea, cantidad: 4 }], motivo: "Demasiado", reintegraStock: true })).status).toBe(409);
    expect((await devolverla(sale.id, { items: [{ saleItemId: linea, cantidad: 2 }], motivo: "Primera", reintegraStock: true })).status).toBe(201);
    expect((await devolverla(sale.id, { items: [{ saleItemId: linea, cantidad: 2 }], motivo: "Segunda", reintegraStock: true })).status).toBe(409);
    expect((await devolverla(sale.id, { items: [{ saleItemId: linea, cantidad: 1 }], motivo: "Tercera", reintegraStock: true })).status).toBe(201);
    expect(await stockDe(p.id)).toBe(10); // 10 - 3 + 2 + 1
  });

  it("valida el cuerpo y las líneas ajenas; y rechaza ventas anuladas", async () => {
    const { producto, venta, devolverla, anularla } = await contexto();
    const p = await producto("Cuaderno", 10);
    const a = (await (await venta({ items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "NEQUI", valor: 2500 }] })).json()).sale;
    const b = (await (await venta({ items: [{ productId: p.id, cantidad: 1 }], pagos: [{ metodo: "NEQUI", valor: 2500 }] })).json()).sale;
    const ok = { items: [{ saleItemId: a.items[0].id, cantidad: 1 }], motivo: "Defecto", reintegraStock: true };
    expect((await devolverla(a.id, { ...ok, items: [] })).status).toBe(400);
    expect((await devolverla(a.id, { ...ok, motivo: "" })).status).toBe(400);
    expect((await devolverla(a.id, { ...ok, items: [{ saleItemId: a.items[0].id, cantidad: 0 }] })).status).toBe(400);
    expect((await devolverla(a.id, { ...ok, items: [{ saleItemId: b.items[0].id, cantidad: 1 }] })).status).toBe(400); // línea de otra venta
    await anularla(b.id);
    expect((await devolverla(b.id, { items: [{ saleItemId: b.items[0].id, cantidad: 1 }], motivo: "Defecto", reintegraStock: true })).status).toBe(409);
    expect((await devolverla(99999, ok)).status).toBe(404);
  });

  it("devolver una venta pagada en efectivo exige caja abierta; una pagada por Nequi no", async () => {
    const { admin, producto, venta, devolverla } = await contexto();
    const p = await producto("Cuaderno", 10);
    const efectivo = (await (await venta({ items: [{ productId: p.id, cantidad: 2 }], pagos: [{ metodo: "EFECTIVO", valor: 5000 }] })).json()).sale;
    const nequi = (await (await venta({ items: [{ productId: p.id, cantidad: 2 }], pagos: [{ metodo: "NEQUI", valor: 5000 }] })).json()).sale;
    await cerrarCaja(admin.id, 105_000);

    const sinCaja = await devolverla(efectivo.id, { items: [{ saleItemId: efectivo.items[0].id, cantidad: 1 }], motivo: "Defecto", reintegraStock: true });
    expect(sinCaja.status).toBe(409);
    expect((await db.saleItem.findUniqueOrThrow({ where: { id: efectivo.items[0].id } })).cantidadDevuelta).toBe(0); // no quedó a medias

    const porNequi = await devolverla(nequi.id, { items: [{ saleItemId: nequi.items[0].id, cantidad: 1 }], motivo: "Defecto", reintegraStock: true });
    expect(porNequi.status).toBe(201);
    const egreso = await db.cashEntry.findFirstOrThrow({ where: { categoria: "Devoluciones" } });
    expect(egreso).toMatchObject({ metodoPago: "NEQUI", sessionId: null, valor: 2500 });
  });
});

describe("buscar producto por código (escáner)", () => {
  beforeEach(resetDb);

  it("encuentra por código de barras o SKU (sin importar mayúsculas) y solo productos vendibles", async () => {
    const { cookie, producto } = await contexto();
    const p = await producto("Cuaderno", 5, { barcode: "7701234567890", sku: "CUA-100" });
    await producto("Descontinuado", 5, { barcode: "111", activo: false });
    await producto("Tóner", 5, { barcode: "222", tipo: "INSUMO" });
    const buscar = (code: string) => lookup(peticion(`/api/products/lookup?code=${encodeURIComponent(code)}`, { cookie }));

    expect((await (await buscar("7701234567890")).json()).product.id).toBe(p.id);
    expect((await (await buscar(" cua-100 ")).json()).product.id).toBe(p.id);
    expect((await buscar("111")).status).toBe(404);
    expect((await buscar("222")).status).toBe(404);
    expect((await buscar("no-existe")).status).toBe(404);
    expect((await buscar("")).status).toBe(400);
    expect((await lookup(peticion("/api/products/lookup?code=1"))).status).toBe(401);
  });
});

describe("productos populares (pantalla de venta)", () => {
  beforeEach(resetDb);

  it("ordena por unidades vendidas en 30 días y deja fuera agotados, inactivos, insumos y ventas viejas o anuladas", async () => {
    const { cookie, producto, venta, anularla } = await contexto();
    const top = await producto("Más vendido", 100);
    const medio = await producto("Mediano", 100);
    const poco = await producto("Poco", 100);
    const agotado = await producto("Se agotó", 3);
    const viejo = await producto("Solo vendió hace meses", 100);
    const anulado = await producto("Su venta se anuló", 100);
    const pago = (n: number) => [{ metodo: "EFECTIVO", valor: 2500 * n }];
    await venta({ items: [{ productId: top.id, cantidad: 9 }], pagos: pago(9) });
    await venta({ items: [{ productId: medio.id, cantidad: 5 }], pagos: pago(5) });
    await venta({ items: [{ productId: poco.id, cantidad: 1 }], pagos: pago(1) });
    await venta({ items: [{ productId: agotado.id, cantidad: 3 }], pagos: pago(3) }); // queda en 0
    const v = (await (await venta({ items: [{ productId: viejo.id, cantidad: 8 }], pagos: pago(8) })).json()).sale;
    await db.sale.update({ where: { id: v.id }, data: { fecha: new Date(Date.now() - 45 * 86_400_000) } });
    const a = (await (await venta({ items: [{ productId: anulado.id, cantidad: 7 }], pagos: pago(7) })).json()).sale;
    await anularla(a.id);

    const res = await popular(peticion("/api/products/popular?limit=10", { cookie }));
    expect(res.status).toBe(200);
    const { products } = await res.json();
    expect(products.map((p: { nombre: string }) => p.nombre)).toEqual(["Más vendido", "Mediano", "Poco"]);
    expect(products[0]).toMatchObject({ stockActual: 91, estadoStock: "DISPONIBLE" });
    expect((await (await popular(peticion("/api/products/popular?limit=2", { cookie }))).json()).products).toHaveLength(2);
    expect((await popular(peticion("/api/products/popular?limit=0", { cookie }))).status).toBe(400);
    expect((await popular(peticion("/api/products/popular"))).status).toBe(401);
  });
});
