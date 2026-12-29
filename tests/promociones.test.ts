import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listarP, POST as crearP } from "@/app/api/promotions/route";
import { PATCH as editarP } from "@/app/api/promotions/[id]/route";
import { POST as vender } from "@/app/api/sales/route";
import { abrirCaja } from "@/modules/caja/service";
import { registrarMovimiento } from "@/modules/inventario/service";
import { calcularPromos, descuentoDeLinea, type Promo } from "@/lib/promos";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const promo = (extra: Partial<Promo>): Promo => ({ id: 1, nombre: "P", tipo: "PORCENTAJE", productId: 1, categoryId: null, cantidadMin: 1, valor: 10, ...extra });
const linea = (extra: object = {}) => ({ productId: 1, categoryId: 5, cantidad: 3, precio: 1000, ...extra });

describe("cálculo de promociones", () => {
  it("porcentaje, lleve/pague y precio por mayor", () => {
    expect(descuentoDeLinea(promo({ tipo: "PORCENTAJE", valor: 10 }), linea())).toBe(300);
    expect(descuentoDeLinea(promo({ tipo: "LLEVE_PAGUE", cantidadMin: 3, valor: 2 }), linea())).toBe(1000); // 3x2
    expect(descuentoDeLinea(promo({ tipo: "LLEVE_PAGUE", cantidadMin: 3, valor: 2 }), linea({ cantidad: 7 }))).toBe(2000); // 2 grupos de 3
    expect(descuentoDeLinea(promo({ tipo: "PRECIO_MAYOR", cantidadMin: 3, valor: 800 }), linea())).toBe(600);
  });
  it("respeta la cantidad mínima y a qué producto o categoría aplica", () => {
    expect(descuentoDeLinea(promo({ cantidadMin: 5 }), linea())).toBe(0);
    expect(descuentoDeLinea(promo({ productId: 2 }), linea())).toBe(0);
    expect(descuentoDeLinea(promo({ productId: null, categoryId: 5 }), linea())).toBe(300);
    expect(descuentoDeLinea(promo({ productId: null, categoryId: 6 }), linea())).toBe(0);
  });
  it("por línea gana la promo que más descuenta, sin acumular, y nunca pasa del valor de la línea", () => {
    const r = calcularPromos([promo({ id: 1, valor: 10 }), promo({ id: 2, tipo: "LLEVE_PAGUE", cantidadMin: 3, valor: 2 })], [linea()]);
    expect(r.aplicadas).toEqual([{ promoId: 2, nombre: "P", productId: 1, descuento: 1000 }]);
    expect(r.total).toBe(1000);
    expect(descuentoDeLinea(promo({ valor: 100 }), linea())).toBe(3000);
  });
});

async function contexto() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  await abrirCaja(admin.id, 100_000);
  const producto = await db.product.create({ data: { nombre: "Lápiz", categoryId: cat.id, precioCompra: 400, precioVenta: 1000 } });
  await db.$transaction((tx) => registrarMovimiento(tx, { productId: producto.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: 100, userId: admin.id }));
  const crear = (body: object) => crearP(peticion("/api/promotions", { method: "POST", cookie, body }));
  const vende = (cantidad: number, descuento = 0, valorPago?: number) =>
    vender(peticion("/api/sales", { method: "POST", cookie, body: { items: [{ productId: producto.id, cantidad }], descuento, pagos: [{ metodo: "EFECTIVO", valor: valorPago ?? cantidad * 1000 }] } }));
  return { admin, cookie, cat, producto, crear, vende };
}

describe("promociones en la venta", () => {
  beforeEach(resetDb);

  it("valida el cuerpo de la promoción", async () => {
    const { crear, producto, cat } = await contexto();
    const ok = { nombre: "3x2 lápices", tipo: "LLEVE_PAGUE", productId: producto.id, cantidadMin: 3, valor: 2 };
    expect((await crear({ ...ok, valor: 3 })).status).toBe(400); // paga lo mismo que lleva
    expect((await crear({ ...ok, productId: producto.id, categoryId: cat.id })).status).toBe(400); // producto y categoría a la vez
    expect((await crear({ ...ok, productId: undefined })).status).toBe(400); // ninguno
    expect((await crear({ ...ok, tipo: "PORCENTAJE", valor: 150, cantidadMin: 1 })).status).toBe(400);
    expect((await crear({ ...ok, desde: "2026-12-10", hasta: "2026-12-01" })).status).toBe(400);
    expect((await crear(ok)).status).toBe(201);
  });

  it("aplica la promo en el servidor: descuenta del total y deja el rastro", async () => {
    const { crear, vende, producto } = await contexto();
    await crear({ nombre: "3x2 lápices", tipo: "LLEVE_PAGUE", productId: producto.id, cantidadMin: 3, valor: 2 });
    const res = await vende(3, 0, 2000); // 3 lápices a 1.000 con 3x2 = 2.000
    expect(res.status).toBe(201);
    const { sale } = await res.json();
    expect(sale).toMatchObject({ subtotal: 3000, descuento: 1000, descuentoPromo: 1000, total: 2000, ganancia: 2000 - 1200 });
    // sin la cantidad mínima no hay promo: el total es el normal
    expect((await vende(2)).status).toBe(201);
  });

  it("cobrar sin tener en cuenta la promo se rechaza", async () => {
    const { crear, vende, producto } = await contexto();
    await crear({ nombre: "10% lápices", tipo: "PORCENTAJE", productId: producto.id, cantidadMin: 1, valor: 10 });
    const res = await vende(2, 0, 2000);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/no suman/i);
  });

  it("no usa promos desactivadas ni vencidas", async () => {
    const { crear, vende, producto, cookie } = await contexto();
    const { promo: p } = await (await crear({ nombre: "10%", tipo: "PORCENTAJE", productId: producto.id, cantidadMin: 1, valor: 10 })).json();
    await editarP(peticion(`/api/promotions/${p.id}`, { method: "PATCH", cookie, body: { activo: false } }), { params: Promise.resolve({ id: String(p.id) }) });
    expect((await vende(2)).status).toBe(201); // total normal
    await crear({ nombre: "Vieja", tipo: "PORCENTAJE", productId: producto.id, cantidadMin: 1, valor: 50, desde: "2020-01-01", hasta: "2020-12-31" });
    expect((await vende(2)).status).toBe(201);
    const lista = await (await listarP(peticion("/api/promotions", { cookie }))).json();
    expect(lista.promos.find((x: { nombre: string }) => x.nombre === "Vieja").vigente).toBe(false);
    const vigentes = await (await listarP(peticion("/api/promotions?vigentes=1", { cookie }))).json();
    expect(vigentes.promos).toHaveLength(0);
  });

  it("el descuento manual se suma a la promo y no puede pasar del resto", async () => {
    const { crear, vende, producto } = await contexto();
    await crear({ nombre: "3x2", tipo: "LLEVE_PAGUE", productId: producto.id, cantidadMin: 3, valor: 2 });
    expect((await vende(3, 2500, 100)).status).toBe(400); // 3000 - 1000 de promo = 2000 máximo de manual
    const ok = await vende(3, 500, 1500);
    expect((await ok.json()).sale).toMatchObject({ descuento: 1500, descuentoPromo: 1000, total: 1500 });
  });
});
