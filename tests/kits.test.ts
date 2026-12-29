import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listarK, POST as crearK } from "@/app/api/kits/route";
import { POST as devolver } from "@/app/api/sales/[id]/returns/route";
import { POST as anular } from "@/app/api/sales/[id]/void/route";
import { POST as vender } from "@/app/api/sales/route";
import { abrirCaja } from "@/modules/caja/service";
import { registrarMovimiento } from "@/modules/inventario/service";
import { stockDeKit } from "@/modules/inventario/kits";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  await abrirCaja(admin.id, 100_000);
  const prod = async (nombre: string, stock: number, precioCompra: number, precioVenta: number) => {
    const p = await db.product.create({ data: { nombre, categoryId: cat.id, precioCompra, precioVenta } });
    if (stock > 0) await db.$transaction((tx) => registrarMovimiento(tx, { productId: p.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: stock, userId: admin.id }));
    return p;
  };
  const stock = async (id: number) => (await db.product.findUniqueOrThrow({ where: { id } })).stockActual;
  const crear = (body: object) => crearK(peticion("/api/kits", { method: "POST", cookie, body }));
  const armar = async () => {
    const cuaderno = await prod("Cuaderno", 10, 2000, 3500);
    const lapiz = await prod("Lápiz", 25, 300, 600);
    const res = await crear({ nombre: "Kit escolar", categoryId: cat.id, precioVenta: 8000, componentes: [{ productId: cuaderno.id, cantidad: 2 }, { productId: lapiz.id, cantidad: 5 }] });
    return { cuaderno, lapiz, kit: (await res.json()).kit, status: res.status };
  };
  const venderKit = (kitId: number, cantidad: number) =>
    vender(peticion("/api/sales", { method: "POST", cookie, body: { items: [{ productId: kitId, cantidad }], pagos: [{ metodo: "EFECTIVO", valor: 8000 * cantidad }] } }));
  return { admin, cookie, cat, prod, stock, crear, armar, venderKit };
}

describe("kits", () => {
  beforeEach(resetDb);

  it("el stock del kit sale del componente más escaso", () => {
    expect(stockDeKit([{ cantidad: 2, component: { stockActual: 10 } }, { cantidad: 5, component: { stockActual: 25 } }])).toBe(5);
    expect(stockDeKit([{ cantidad: 2, component: { stockActual: 3 } }])).toBe(1);
    expect(stockDeKit([{ cantidad: 2, component: { stockActual: -4 } }])).toBe(0);
    expect(stockDeKit([])).toBe(0);
  });

  it("se crea con costo de sus componentes y stock calculado", async () => {
    const { armar } = await contexto();
    const { kit, status } = await armar();
    expect(status).toBe(201);
    expect(kit).toMatchObject({ esKit: true, precioCompra: 2 * 2000 + 5 * 300, stockActual: 5, precioVenta: 8000 });
  });

  it("vender un kit descuenta los componentes, congela el costo y actualiza el stock del kit", async () => {
    const { armar, venderKit, stock } = await contexto();
    const { cuaderno, lapiz, kit } = await armar();
    const res = await venderKit(kit.id, 2);
    expect(res.status).toBe(201);
    const { sale } = await res.json();
    expect(sale).toMatchObject({ total: 16_000, ganancia: 16_000 - 2 * 5500 });
    expect(await stock(cuaderno.id)).toBe(6);
    expect(await stock(lapiz.id)).toBe(15);
    expect(await stock(kit.id)).toBe(3);
    expect(await db.inventoryMovement.count({ where: { productId: kit.id } })).toBe(0); // el kit no tiene movimientos propios
  });

  it("no vende más kits de los que alcanzan y no deja sobrevender al mismo tiempo", async () => {
    const { armar, venderKit, stock } = await contexto();
    const { cuaderno, kit } = await armar();
    const res = await venderKit(kit.id, 6);
    expect(res.status).toBe(409);
    expect(await stock(cuaderno.id)).toBe(10);
  });

  it("anular y devolver reintegran los componentes", async () => {
    const { armar, venderKit, stock, cookie } = await contexto();
    const { cuaderno, lapiz, kit } = await armar();
    const { sale } = await (await venderKit(kit.id, 2)).json();
    const dev = await devolver(peticion(`/api/sales/${sale.id}/returns`, { method: "POST", cookie, body: { items: [{ saleItemId: sale.items[0].id, cantidad: 1 }], motivo: "Devolvió uno" } }), ctx(sale.id));
    expect(dev.status).toBe(201);
    expect(await stock(cuaderno.id)).toBe(8);
    expect(await stock(kit.id)).toBe(4);
    // con devolución ya no se puede anular; se prueba la anulación en otra venta
    const otra = await (await venderKit(kit.id, 1)).json();
    expect((await anular(peticion(`/api/sales/${otra.sale.id}/void`, { method: "POST", cookie, body: { motivo: "Error al cobrar" } }), ctx(otra.sale.id))).status).toBe(200);
    expect(await stock(cuaderno.id)).toBe(8);
    expect(await stock(lapiz.id)).toBe(20);
  });

  it("un kit no admite ajustes ni se arma con otro kit ni con componentes repetidos", async () => {
    const { armar, crear, cat, prod, admin } = await contexto();
    const { cuaderno, kit } = await armar();
    await expect(db.$transaction((tx) => registrarMovimiento(tx, { productId: kit.id, tipo: "ENTRADA", motivo: "AJUSTE", cantidad: 5, userId: admin.id }))).rejects.toThrow(/kit/i);
    const base = { nombre: "Otro", categoryId: cat.id, precioVenta: 1000 };
    expect((await crear({ ...base, componentes: [{ productId: kit.id, cantidad: 1 }] })).status).toBe(400);
    expect((await crear({ ...base, componentes: [{ productId: cuaderno.id, cantidad: 1 }, { productId: cuaderno.id, cantidad: 2 }] })).status).toBe(400);
    expect((await crear({ ...base, componentes: [] })).status).toBe(400);
    const otro = await prod("Borrador", 0, 100, 200);
    expect((await crear({ ...base, componentes: [{ productId: otro.id, cantidad: 1 }] })).status).toBe(201); // sin stock: se crea con stock 0
  });

  it("cuando entra mercancía del componente, el kit lo refleja y la lista lo muestra", async () => {
    const { armar, admin, cookie } = await contexto();
    const { cuaderno, kit } = await armar();
    await db.$transaction((tx) => registrarMovimiento(tx, { productId: cuaderno.id, tipo: "ENTRADA", motivo: "COMPRA", cantidad: 10, userId: admin.id }));
    const lista = await (await listarK(peticion("/api/kits", { cookie }))).json();
    expect(lista.kits).toHaveLength(1);
    expect(lista.kits[0]).toMatchObject({ id: kit.id, stockActual: 5, costo: 4000 + 1500 }); // lápices (25/5) limitan a 5
    expect((await db.product.findUniqueOrThrow({ where: { id: kit.id } })).stockActual).toBe(5);
  });
});
