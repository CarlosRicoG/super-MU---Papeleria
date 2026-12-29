import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listarQ, POST as crearQ } from "@/app/api/quotes/route";
import { GET as detalleQ, PATCH as editarQ } from "@/app/api/quotes/[id]/route";
import { POST as vender } from "@/app/api/sales/route";
import { abrirCaja } from "@/modules/caja/service";
import { crearCotizacion, estaVencida } from "@/modules/cotizaciones/service";
import { registrarMovimiento } from "@/modules/inventario/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  await abrirCaja(admin.id, 100_000);
  const prod = async (nombre: string, precioVenta: number, extra: object = {}) => {
    const p = await db.product.create({ data: { nombre, categoryId: cat.id, precioCompra: 100, precioVenta, ...extra } });
    await db.$transaction((tx) => registrarMovimiento(tx, { productId: p.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: 50, userId: admin.id }));
    return p;
  };
  const crear = (body: object) => crearQ(peticion("/api/quotes", { method: "POST", cookie, body }));
  return { admin, cookie, prod, crear };
}

describe("cotizaciones", () => {
  beforeEach(resetDb);

  it("crea con precios congelados, número consecutivo y vigencia", async () => {
    const { prod, crear } = await contexto();
    const a = await prod("Cuaderno", 4000);
    const b = await prod("Lápiz", 800);
    const res = await crear({ cliente: "Colegio San José", validezDias: 10, items: [{ productId: a.id, cantidad: 30 }, { productId: b.id, cantidad: 100 }] });
    expect(res.status).toBe(201);
    const { quote } = await res.json();
    expect(quote).toMatchObject({ nro: 1, cliente: "Colegio San José", total: 30 * 4000 + 100 * 800, estado: "ABIERTA" });
    expect(quote.items).toHaveLength(2);
    await db.product.update({ where: { id: a.id }, data: { precioVenta: 9999 } }); // el precio cotizado no cambia
    const det = await (await (await import("@/app/api/quotes/[id]/route")).GET(peticion(`/api/quotes/${quote.id}`, { cookie: await cookieDe(await db.user.findFirstOrThrow({ include: { role: true } })) }), ctx(quote.id))).json();
    expect(det.quote.items.find((i: { productId: number }) => i.productId === a.id).precioUnitario).toBe(4000);
    expect((await (await crear({ cliente: "Otro", items: [{ productId: b.id, cantidad: 1 }] })).json()).quote.nro).toBe(2);
  });

  it("valida el cuerpo y los productos", async () => {
    const { prod, crear } = await contexto();
    const a = await prod("Cuaderno", 4000);
    const insumo = await prod("Resma insumo", 100, { tipo: "INSUMO" });
    expect((await crear({ cliente: "X", items: [{ productId: a.id, cantidad: 1 }] })).status).toBe(400); // nombre muy corto
    expect((await crear({ cliente: "Colegio", items: [] })).status).toBe(400);
    expect((await crear({ cliente: "Colegio", items: [{ productId: a.id, cantidad: 0 }] })).status).toBe(400);
    expect((await crear({ cliente: "Colegio", items: [{ productId: a.id, cantidad: 1 }, { productId: a.id, cantidad: 2 }] })).status).toBe(400);
    expect((await crear({ cliente: "Colegio", items: [{ productId: insumo.id, cantidad: 1 }] })).status).toBe(400);
    expect((await crear({ cliente: "Colegio", items: [{ productId: 99999, cantidad: 1 }] })).status).toBe(400);
  });

  it("se deduce vencida cuando pasa la fecha, y se puede cancelar una sola vez", async () => {
    const { admin, prod, cookie } = await contexto();
    const a = await prod("Cuaderno", 4000);
    const q = await crearCotizacion(admin.id, { cliente: "Colegio", validezDias: 5, items: [{ productId: a.id, cantidad: 1 }] }, new Date(2026, 0, 1));
    expect(estaVencida(q, new Date(2026, 0, 7, 1))).toBe(true);
    expect(estaVencida(q, new Date(2026, 0, 6, 12))).toBe(false); // vale hasta el final del último día
    const cancelar = () => editarQ(peticion(`/api/quotes/${q.id}`, { method: "PATCH", cookie, body: { estado: "CANCELADA" } }), ctx(q.id));
    expect((await cancelar()).status).toBe(200);
    expect((await cancelar()).status).toBe(409);
    const lista = await (await listarQ(peticion("/api/quotes?estado=CANCELADA", { cookie }))).json();
    expect(lista.items).toHaveLength(1);
  });

  it("cargar para vender trae precio y stock de hoy y omite productos desactivados", async () => {
    const { admin, prod, cookie } = await contexto();
    const a = await prod("Cuaderno", 4000);
    const b = await prod("Lápiz", 800);
    const q = await crearCotizacion(admin.id, { cliente: "Colegio", validezDias: 15, items: [{ productId: a.id, cantidad: 3 }, { productId: b.id, cantidad: 5 }] });
    await db.product.update({ where: { id: b.id }, data: { activo: false } });
    const r = await (await detalleQ(peticion(`/api/quotes/${q.id}?paraVender=1`, { cookie }), ctx(q.id))).json();
    expect(r.quote.items.map((i: { nombre: string }) => i.nombre)).toEqual(["Cuaderno"]);
    expect(r.quote.items[0]).toMatchObject({ cantidadCotizada: 3, precioCotizado: 4000, stockActual: 50 });
    expect(r.quote.omitidos).toEqual(["Lápiz"]);
  });

  it("al vender con cotizacionId queda convertida y ya no se puede volver a cargar", async () => {
    const { admin, prod, cookie } = await contexto();
    const a = await prod("Cuaderno", 4000);
    const q = await crearCotizacion(admin.id, { cliente: "Colegio", validezDias: 15, items: [{ productId: a.id, cantidad: 2 }] });
    const res = await vender(peticion("/api/sales", { method: "POST", cookie, body: { cotizacionId: q.id, items: [{ productId: a.id, cantidad: 2 }], pagos: [{ metodo: "EFECTIVO", valor: 8000 }] } }));
    expect(res.status).toBe(201);
    const { sale } = await res.json();
    expect(await db.quote.findUniqueOrThrow({ where: { id: q.id } })).toMatchObject({ estado: "CONVERTIDA", saleId: sale.id });
    const otra = await detalleQ(peticion(`/api/quotes/${q.id}?paraVender=1`, { cookie }), ctx(q.id));
    expect(otra.status).toBe(409);
  });

  it("exige sesión y permiso", async () => {
    await contexto();
    expect((await listarQ(peticion("/api/quotes"))).status).toBe(401);
    const limitado = await crearUsuario("LIMITADO");
    expect((await listarQ(peticion("/api/quotes", { cookie: await cookieDe(limitado) }))).status).toBe(403);
  });
});
