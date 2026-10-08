import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listar, POST as crear } from "@/app/api/purchases/route";
import { GET as detalle } from "@/app/api/purchases/[id]/route";
import { POST as abonar } from "@/app/api/purchases/[id]/pay/route";
import { POST as anular } from "@/app/api/purchases/[id]/void/route";
import { registrarMovimiento } from "@/modules/inventario/service";
import { obtenerProveedor } from "@/modules/proveedores/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  const proveedor = await db.supplier.create({ data: { nombre: "Papelera Central" } });
  const producto = (nombre: string, stock = 0, extra: object = {}) =>
    db.product.create({ data: { nombre, categoryId: cat.id, precioCompra: 1000, precioVenta: 1800, ...extra } }).then(async (p) => {
      if (stock > 0) await db.$transaction((tx) => registrarMovimiento(tx, { productId: p.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: stock, userId: admin.id }));
      return db.product.findUniqueOrThrow({ where: { id: p.id } });
    });
  const nueva = (body: object) => crear(peticion("/api/purchases", { method: "POST", cookie, body }));
  const pagar = (id: number, body: object) => abonar(peticion(`/api/purchases/${id}/pay`, { method: "POST", cookie, body }), ctx(id));
  const anularla = (id: number, body: object = { motivo: "Error de digitación" }) => anular(peticion(`/api/purchases/${id}/void`, { method: "POST", cookie, body }), ctx(id));
  const stockDe = async (id: number) => (await db.product.findUniqueOrThrow({ where: { id } })).stockActual;
  return { admin, cookie, proveedor, producto, nueva, pagar, anularla, stockDe };
}

describe("crear compra", () => {
  beforeEach(resetDb);

  it("sube el stock, actualiza el precio de compra, deja movimientos y calcula el total", async () => {
    const { admin, proveedor, producto, nueva, stockDe } = await contexto();
    const a = await producto("Cuaderno", 5);
    const b = await producto("Lápiz", 0);
    const res = await nueva({
      supplierId: proveedor.id, nroFactura: "F-100", notas: "Entrega parcial",
      items: [{ productId: a.id, cantidad: 20, precioUnitario: 3000 }, { productId: b.id, cantidad: 100, precioUnitario: 450 }],
    });
    expect(res.status).toBe(201);
    const { purchase } = await res.json();
    expect(purchase).toMatchObject({ total: 20 * 3000 + 100 * 450, pagado: 0, estadoPago: "PENDIENTE", estado: "CONFIRMADA", nroFactura: "F-100" });
    expect(purchase.items).toHaveLength(2);

    expect(await stockDe(a.id)).toBe(25);
    expect(await stockDe(b.id)).toBe(100);
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).precioCompra).toBe(3000);
    const movs = await db.inventoryMovement.findMany({ where: { motivo: "COMPRA" } });
    expect(movs).toHaveLength(2);
    expect(movs[0]).toMatchObject({ tipo: "ENTRADA", refTipo: "Purchase", refId: purchase.id, userId: admin.id });
    expect(await db.auditLog.count({ where: { accion: "COMPRA_CONFIRMADA", entidadId: purchase.id } })).toBe(1);
  });

  it("el pago inicial define el estado: pagada, parcial o pendiente; y alimenta la deuda del proveedor", async () => {
    const { proveedor, producto, nueva } = await contexto();
    const p = await producto("Cuaderno");
    const item = [{ productId: p.id, cantidad: 10, precioUnitario: 1000 }]; // total 10.000
    const pagada = (await (await nueva({ supplierId: proveedor.id, items: item, pago: { valor: 10_000, metodo: "TRANSFERENCIA" } })).json()).purchase;
    const parcial = (await (await nueva({ supplierId: proveedor.id, items: item, pago: { valor: 4_000, metodo: "EFECTIVO" } })).json()).purchase;
    const pendiente = (await (await nueva({ supplierId: proveedor.id, items: item })).json()).purchase;
    expect([pagada.estadoPago, parcial.estadoPago, pendiente.estadoPago]).toEqual(["PAGADA", "PARCIAL", "PENDIENTE"]);
    expect([pagada.pagado, parcial.pagado, pendiente.pagado]).toEqual([10_000, 4_000, 0]);
    expect(parcial.payments).toHaveLength(1);
    const s = await obtenerProveedor(proveedor.id);
    expect(s).toMatchObject({ totalComprado: 30_000, saldoPendiente: 16_000, comprasPendientes: 2 });
  });

  it("rechaza datos inválidos con 400 y no deja nada a medias", async () => {
    const { proveedor, producto, nueva, stockDe } = await contexto();
    const p = await producto("Cuaderno", 3);
    const inactivo = await producto("Descontinuado", 0, { activo: false });
    const ok = { productId: p.id, cantidad: 5, precioUnitario: 1000 };
    const casos: Array<[string, object]> = [
      ["sin productos", { supplierId: proveedor.id, items: [] }],
      ["producto repetido", { supplierId: proveedor.id, items: [ok, ok] }],
      ["cantidad cero", { supplierId: proveedor.id, items: [{ ...ok, cantidad: 0 }] }],
      ["cantidad decimal", { supplierId: proveedor.id, items: [{ ...ok, cantidad: 1.5 }] }],
      ["precio negativo", { supplierId: proveedor.id, items: [{ ...ok, precioUnitario: -5 }] }],
      ["proveedor inexistente", { supplierId: 99999, items: [ok] }],
      ["producto inexistente", { supplierId: proveedor.id, items: [{ ...ok, productId: 99999 }] }],
      ["producto inactivo", { supplierId: proveedor.id, items: [{ ...ok, productId: inactivo.id }] }],
      ["pago mayor al total", { supplierId: proveedor.id, items: [ok], pago: { valor: 5_001, metodo: "EFECTIVO" } }],
      ["pago en cero", { supplierId: proveedor.id, items: [ok], pago: { valor: 0, metodo: "EFECTIVO" } }],
      ["método inválido", { supplierId: proveedor.id, items: [ok], pago: { valor: 100, metodo: "TRUEQUE" } }],
      ["fecha futura", { supplierId: proveedor.id, items: [ok], fecha: "2999-01-01" }],
    ];
    for (const [nombre, body] of casos) expect((await nueva(body)).status, nombre).toBe(400);

    await db.supplier.update({ where: { id: proveedor.id }, data: { activo: false } });
    expect((await nueva({ supplierId: proveedor.id, items: [ok] })).status).toBe(400); // proveedor desactivado

    expect(await stockDe(p.id)).toBe(3);
    expect(await db.purchase.count()).toBe(0);
    expect(await db.inventoryMovement.count({ where: { motivo: "COMPRA" } })).toBe(0);
  });

  it("no permite registrar dos veces la misma factura del mismo proveedor (409)", async () => {
    const { proveedor, producto, nueva } = await contexto();
    const p = await producto("Cuaderno");
    const body = { supplierId: proveedor.id, nroFactura: "F-200", items: [{ productId: p.id, cantidad: 1, precioUnitario: 100 }] };
    expect((await nueva(body)).status).toBe(201);
    expect((await nueva({ ...body, nroFactura: " f-200 " })).status).toBe(409);
    const otro = await db.supplier.create({ data: { nombre: "Otro Proveedor" } });
    expect((await nueva({ ...body, supplierId: otro.id })).status).toBe(201); // otra empresa, mismo número: válido
  });
});

describe("abonos a una compra", () => {
  beforeEach(resetDb);

  it("abona hasta saldar y cambia el estado; no deja pasarse del saldo", async () => {
    const { proveedor, producto, nueva, pagar } = await contexto();
    const p = await producto("Cuaderno");
    const { purchase } = await (await nueva({ supplierId: proveedor.id, items: [{ productId: p.id, cantidad: 10, precioUnitario: 1000 }] })).json();

    const a1 = await pagar(purchase.id, { valor: 3_000, metodo: "NEQUI" });
    expect(a1.status).toBe(201);
    expect((await a1.json()).purchase).toMatchObject({ pagado: 3_000, estadoPago: "PARCIAL" });
    expect((await pagar(purchase.id, { valor: 7_001, metodo: "EFECTIVO" })).status).toBe(409);
    expect((await pagar(purchase.id, { valor: 0, metodo: "EFECTIVO" })).status).toBe(400);
    expect((await pagar(purchase.id, { valor: 100, metodo: "TRUEQUE" })).status).toBe(400);
    const a2 = await pagar(purchase.id, { valor: 7_000, metodo: "TRANSFERENCIA" });
    expect((await a2.json()).purchase).toMatchObject({ pagado: 10_000, estadoPago: "PAGADA" });
    expect((await pagar(purchase.id, { valor: 1, metodo: "EFECTIVO" })).status).toBe(409); // ya está saldada
    expect(await db.purchasePayment.count({ where: { purchaseId: purchase.id } })).toBe(2);
  });

  it("no se puede abonar a una compra anulada (409) ni a una inexistente (404)", async () => {
    const { proveedor, producto, nueva, pagar, anularla } = await contexto();
    const p = await producto("Cuaderno");
    const { purchase } = await (await nueva({ supplierId: proveedor.id, items: [{ productId: p.id, cantidad: 2, precioUnitario: 1000 }] })).json();
    await anularla(purchase.id);
    expect((await pagar(purchase.id, { valor: 100, metodo: "EFECTIVO" })).status).toBe(409);
    expect((await pagar(99999, { valor: 100, metodo: "EFECTIVO" })).status).toBe(404);
  });
});

describe("anular compra", () => {
  beforeEach(resetDb);

  it("revierte el stock con movimientos inversos y deja de contar en la deuda", async () => {
    const { proveedor, producto, nueva, anularla, stockDe } = await contexto();
    const p = await producto("Cuaderno", 4);
    const { purchase } = await (await nueva({ supplierId: proveedor.id, items: [{ productId: p.id, cantidad: 10, precioUnitario: 1000 }] })).json();
    expect(await stockDe(p.id)).toBe(14);

    const res = await anularla(purchase.id, { motivo: "La mercancía llegó equivocada" });
    expect(res.status).toBe(200);
    expect((await res.json()).purchase.estado).toBe("ANULADA");
    expect(await stockDe(p.id)).toBe(4);
    expect(await db.inventoryMovement.count({ where: { motivo: "ANULACION_COMPRA", tipo: "SALIDA", cantidad: 10 } })).toBe(1);
    expect(await db.auditLog.count({ where: { accion: "COMPRA_ANULADA", entidadId: purchase.id } })).toBe(1);
    expect(await obtenerProveedor(proveedor.id)).toMatchObject({ totalComprado: 0, saldoPendiente: 0 });
    expect((await anularla(purchase.id)).status).toBe(409); // doble anulación
  });

  it("si parte de la mercancía ya se vendió, no se anula y no cambia nada (409)", async () => {
    const { admin, proveedor, producto, nueva, anularla, stockDe } = await contexto();
    const p = await producto("Cuaderno", 0);
    const { purchase } = await (await nueva({ supplierId: proveedor.id, items: [{ productId: p.id, cantidad: 10, precioUnitario: 1000 }] })).json();
    await db.$transaction((tx) => registrarMovimiento(tx, { productId: p.id, tipo: "SALIDA", motivo: "VENTA", cantidad: 7, userId: admin.id }));
    const res = await anularla(purchase.id);
    expect(res.status).toBe(409);
    expect(await stockDe(p.id)).toBe(3);
    expect((await db.purchase.findUniqueOrThrow({ where: { id: purchase.id } })).estado).toBe("CONFIRMADA");
  });

  it("exige un motivo", async () => {
    const { proveedor, producto, nueva, anularla } = await contexto();
    const p = await producto("Cuaderno");
    const { purchase } = await (await nueva({ supplierId: proveedor.id, items: [{ productId: p.id, cantidad: 1, precioUnitario: 100 }] })).json();
    expect((await anularla(purchase.id, { motivo: "" })).status).toBe(400);
    expect((await anularla(purchase.id, {})).status).toBe(400);
  });
});

describe("historial de compras y permisos", () => {
  beforeEach(resetDb);

  it("filtra por proveedor, estado, estado de pago, fechas y texto; pagina; trae el detalle", async () => {
    const { cookie, proveedor, producto, nueva, pagar, anularla } = await contexto();
    const otro = await db.supplier.create({ data: { nombre: "Útiles del Sur" } });
    const p = await producto("Cuaderno");
    const item = [{ productId: p.id, cantidad: 2, precioUnitario: 1000 }];
    const a = (await (await nueva({ supplierId: proveedor.id, nroFactura: "A-1", items: item })).json()).purchase;
    const b = (await (await nueva({ supplierId: proveedor.id, nroFactura: "A-2", items: item, pago: { valor: 2000, metodo: "EFECTIVO" } })).json()).purchase;
    const c = (await (await nueva({ supplierId: otro.id, nroFactura: "B-1", items: item })).json()).purchase;
    await pagar(a.id, { valor: 500, metodo: "EFECTIVO" });
    await anularla(c.id);
    await db.purchase.update({ where: { id: a.id }, data: { fecha: new Date(2026, 0, 10) } });

    const lista = async (qs = "") => (await (await listar(peticion(`/api/purchases${qs}`, { cookie }))).json());
    expect((await lista()).total).toBe(3);
    expect((await lista(`?supplierId=${otro.id}`)).total).toBe(1);
    expect((await lista("?estado=ANULADA")).total).toBe(1);
    expect((await lista("?estadoPago=PAGADA")).items.map((x: { id: number }) => x.id)).toEqual([b.id]);
    expect((await lista("?estadoPago=PARCIAL")).items.map((x: { id: number }) => x.id)).toEqual([a.id]);
    expect((await lista("?q=a-2")).total).toBe(1);
    expect((await lista("?q=sur")).total).toBe(1); // por nombre del proveedor
    expect((await lista("?desde=2026-01-01&hasta=2026-01-31")).items.map((x: { id: number }) => x.id)).toEqual([a.id]);
    const pag = await lista("?pageSize=2&page=2");
    expect(pag).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(pag.items).toHaveLength(1);

    const d = await (await detalle(peticion(`/api/purchases/${b.id}`, { cookie }), ctx(b.id))).json();
    expect(d.purchase).toMatchObject({ nroFactura: "A-2", supplier: { nombre: "Papelera Central" } });
    expect(d.purchase.items[0]).toMatchObject({ cantidad: 2, product: { nombre: "Cuaderno" } });
    expect(d.purchase.payments).toHaveLength(1);
    expect((await detalle(peticion("/api/purchases/99999", { cookie }), ctx(99999))).status).toBe(404);
    expect((await detalle(peticion("/api/purchases/abc", { cookie }), ctx("abc"))).status).toBe(400);
  });

  it("401 sin sesión y 403 sin permisos", async () => {
    await contexto();
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await listar(peticion("/api/purchases"))).status).toBe(401);
    expect((await listar(peticion("/api/purchases", { cookie: limitado }))).status).toBe(403);
    expect((await crear(peticion("/api/purchases", { method: "POST", cookie: limitado, body: {} }))).status).toBe(403);
  });
});
