import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listarCli, POST as crearCli } from "@/app/api/customers/route";
import { GET as detalleCli, PATCH as editarCli } from "@/app/api/customers/[id]/route";
import { POST as abonar } from "@/app/api/customers/[id]/payments/route";
import { POST as devolver } from "@/app/api/sales/[id]/returns/route";
import { POST as anular } from "@/app/api/sales/[id]/void/route";
import { POST as vender } from "@/app/api/sales/route";
import { abrirCaja, cajaActual } from "@/modules/caja/service";
import { registrarMovimiento } from "@/modules/inventario/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto(conCaja = true) {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  if (conCaja) await abrirCaja(admin.id, 100_000);
  const producto = await db.product.create({ data: { nombre: "Cuaderno", categoryId: cat.id, precioCompra: 1000, precioVenta: 2500 } });
  await db.$transaction((tx) => registrarMovimiento(tx, { productId: producto.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: 100, userId: admin.id }));
  const cliente = async (body: object = { nombre: "Doña Rosa" }) => (await (await crearCli(peticion("/api/customers", { method: "POST", cookie, body }))).json()).customer;
  const fiar = (customerId: number | undefined, cantidad: number, extra: object = {}) =>
    vender(peticion("/api/sales", { method: "POST", cookie, body: { customerId, items: [{ productId: producto.id, cantidad }], pagos: [{ metodo: "FIADO", valor: cantidad * 2500 }], ...extra } }));
  const saldo = async (id: number) => (await (await detalleCli(peticion(`/api/customers/${id}`, { cookie }), ctx(id))).json()).customer.saldo as number;
  const abono = (id: number, body: object) => abonar(peticion(`/api/customers/${id}/payments`, { method: "POST", cookie, body }), ctx(id));
  const esperado = async () => (await cajaActual(admin.id)).resumen?.efectivoEsperado ?? 0;
  return { admin, cookie, producto, cliente, fiar, saldo, abono, esperado };
}

describe("clientes", () => {
  beforeEach(resetDb);

  it("crea, lista y no permite duplicados", async () => {
    const { cookie, cliente } = await contexto();
    await cliente({ nombre: "Doña Rosa", documento: "123", telefono: "300 111 2233" });
    const dup = await crearCli(peticion("/api/customers", { method: "POST", cookie, body: { nombre: "doña rosa" } }));
    expect(dup.status).toBe(409);
    const dupDoc = await crearCli(peticion("/api/customers", { method: "POST", cookie, body: { nombre: "Otro", documento: "123" } }));
    expect(dupDoc.status).toBe(409);
    const lista = await (await listarCli(peticion("/api/customers?q=rosa", { cookie }))).json();
    expect(lista.items).toHaveLength(1);
    expect(lista.items[0].saldo).toBe(0);
  });

  it("exige sesión y permiso", async () => {
    await contexto();
    expect((await listarCli(peticion("/api/customers"))).status).toBe(401);
    const limitado = await crearUsuario("LIMITADO");
    const res = await listarCli(peticion("/api/customers", { cookie: await cookieDe(limitado) }));
    expect(res.status).toBe(403);
  });
});

describe("venta fiada", () => {
  beforeEach(resetDb);

  it("fía a un cliente: baja stock, no mueve el efectivo y suma al saldo", async () => {
    const { cliente, fiar, saldo, esperado, producto } = await contexto();
    const c = await cliente();
    const antes = await esperado();
    const res = await fiar(c.id, 4);
    expect(res.status).toBe(201);
    expect(await saldo(c.id)).toBe(10_000);
    expect(await esperado()).toBe(antes);
    expect((await db.product.findUniqueOrThrow({ where: { id: producto.id } })).stockActual).toBe(96);
  });

  it("fiar sin cliente se rechaza", async () => {
    const { fiar } = await contexto();
    const res = await fiar(undefined, 1);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/cliente/i);
  });

  it("no se le fía a un cliente desactivado ni inexistente", async () => {
    const { cliente, fiar, cookie } = await contexto();
    const c = await cliente();
    await editarCli(peticion(`/api/customers/${c.id}`, { method: "PATCH", cookie, body: { activo: false } }), ctx(c.id));
    expect((await fiar(c.id, 1)).status).toBe(400);
    expect((await fiar(99999, 1)).status).toBe(400);
  });

  it("respeta el cupo de crédito", async () => {
    const { cliente, fiar, saldo } = await contexto();
    const c = await cliente({ nombre: "Pedro", limiteCredito: 10_000 });
    expect((await fiar(c.id, 4)).status).toBe(201); // 10.000, justo en el tope
    const res = await fiar(c.id, 1);
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/cupo/i);
    expect(await saldo(c.id)).toBe(10_000);
  });

  it("pago mixto: solo la parte fiada queda como deuda", async () => {
    const { cliente, producto, cookie, saldo, esperado } = await contexto();
    const c = await cliente();
    const antes = await esperado();
    const res = await vender(peticion("/api/sales", { method: "POST", cookie, body: {
      customerId: c.id, items: [{ productId: producto.id, cantidad: 4 }],
      pagos: [{ metodo: "EFECTIVO", valor: 4000 }, { metodo: "FIADO", valor: 6000 }],
    } }));
    expect(res.status).toBe(201);
    expect(await saldo(c.id)).toBe(6000);
    expect(await esperado()).toBe(antes + 4000);
  });

  it("anular una venta fiada borra esa deuda", async () => {
    const { cliente, fiar, saldo, cookie } = await contexto();
    const c = await cliente();
    const { sale } = await (await fiar(c.id, 2)).json();
    expect(await saldo(c.id)).toBe(5000);
    await anular(peticion(`/api/sales/${sale.id}/void`, { method: "POST", cookie, body: { motivo: "Se equivocó" } }), ctx(sale.id));
    expect(await saldo(c.id)).toBe(0);
  });

  it("devolver una venta fiada rebaja la deuda y no saca plata de la caja", async () => {
    const { cliente, fiar, saldo, cookie, esperado } = await contexto();
    const c = await cliente();
    const { sale } = await (await fiar(c.id, 4)).json();
    const antes = await esperado();
    const res = await devolver(peticion(`/api/sales/${sale.id}/returns`, { method: "POST", cookie, body: { items: [{ saleItemId: sale.items[0].id, cantidad: 1 }], motivo: "Devolvió uno" } }), ctx(sale.id));
    expect(res.status).toBe(201);
    expect(await saldo(c.id)).toBe(7500);
    expect(await esperado()).toBe(antes);
  });
});

describe("abonos", () => {
  beforeEach(resetDb);

  it("un abono en efectivo reduce el saldo y entra a la caja", async () => {
    const { cliente, fiar, abono, saldo, esperado } = await contexto();
    const c = await cliente();
    await fiar(c.id, 4);
    const antes = await esperado();
    const res = await abono(c.id, { valor: 4000, metodo: "EFECTIVO" });
    expect(res.status).toBe(201);
    expect((await res.json()).saldo).toBe(6000);
    expect(await saldo(c.id)).toBe(6000);
    expect(await esperado()).toBe(antes + 4000);
  });

  it("un abono por transferencia no toca el efectivo", async () => {
    const { cliente, fiar, abono, saldo, esperado } = await contexto();
    const c = await cliente();
    await fiar(c.id, 2);
    const antes = await esperado();
    expect((await abono(c.id, { valor: 5000, metodo: "TRANSFERENCIA" })).status).toBe(201);
    expect(await saldo(c.id)).toBe(0);
    expect(await esperado()).toBe(antes);
  });

  it("no deja abonar más de lo que se debe, ni sin deuda, ni en efectivo sin caja", async () => {
    const { cliente, fiar, abono, admin } = await contexto();
    const c = await cliente();
    expect((await abono(c.id, { valor: 100, metodo: "EFECTIVO" })).status).toBe(409); // sin deuda
    await fiar(c.id, 2);
    expect((await abono(c.id, { valor: 5001, metodo: "EFECTIVO" })).status).toBe(409); // más que el saldo
    await db.cashSession.updateMany({ where: { userId: admin.id }, data: { estado: "CERRADA" } });
    expect((await abono(c.id, { valor: 1000, metodo: "EFECTIVO" })).status).toBe(409); // sin caja abierta
    expect((await abono(c.id, { valor: 1000, metodo: "NEQUI" })).status).toBe(201);
  });

  it("valida el cuerpo del abono", async () => {
    const { cliente, abono } = await contexto();
    const c = await cliente();
    expect((await abono(c.id, { valor: 0, metodo: "EFECTIVO" })).status).toBe(400);
    expect((await abono(c.id, { valor: 100, metodo: "FIADO" })).status).toBe(400);
  });

  it("no se desactiva a un cliente que debe", async () => {
    const { cliente, fiar, cookie } = await contexto();
    const c = await cliente();
    await fiar(c.id, 1);
    const res = await editarCli(peticion(`/api/customers/${c.id}`, { method: "PATCH", cookie, body: { activo: false } }), ctx(c.id));
    expect(res.status).toBe(409);
  });

  it("el filtro 'con deuda' solo trae a quienes deben", async () => {
    const { cliente, fiar, cookie } = await contexto();
    const a = await cliente({ nombre: "Debe" });
    await cliente({ nombre: "Al día" });
    await fiar(a.id, 1);
    const lista = await (await listarCli(peticion("/api/customers?conDeuda=1", { cookie }))).json();
    expect(lista.items.map((x: { nombre: string }) => x.nombre)).toEqual(["Debe"]);
    expect(lista.total).toBe(1);
  });
});
