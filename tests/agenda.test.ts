import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as crear } from "@/app/api/purchases/route";
import { GET as agendaApi } from "@/app/api/purchases/agenda/route";
import { agendaPagos } from "@/modules/compras/agenda";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const HOY = new Date(2026, 9, 28, 10, 0, 0); // 28 oct 2026
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const enDias = (n: number) => iso(new Date(2026, 9, 28 + n));

async function base() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  const prov = await db.supplier.create({ data: { nombre: "Papelera Central" } });
  const prov2 = await db.supplier.create({ data: { nombre: "Distribuidora Sol" } });
  const producto = await db.product.create({ data: { nombre: "Cuaderno", categoryId: cat.id, precioCompra: 1000, precioVenta: 1800 } });
  const compra = (body: object) =>
    crear(peticion("/api/purchases", { method: "POST", cookie, body: { supplierId: prov.id, items: [{ productId: producto.id, cantidad: 10, precioUnitario: 1000 }], ...body } }));
  return { cookie, prov, prov2, producto, compra };
}

describe("vencimiento de compras", () => {
  beforeEach(resetDb);

  it("guarda el vencimiento indicado", async () => {
    const { compra } = await base();
    const res = await compra({ fecha: enDias(0), vencimiento: enDias(10) });
    expect(res.status).toBe(201);
    const { purchase } = await res.json();
    expect(iso(new Date(purchase.vencimiento))).toBe(enDias(10));
  });

  it("sin vencimiento y con saldo, asume 30 días desde la fecha de la compra", async () => {
    const { compra } = await base();
    const { purchase } = await (await compra({ fecha: "2026-10-01" })).json();
    expect(iso(new Date(purchase.vencimiento))).toBe("2026-10-31");
  });

  it("rechaza un vencimiento anterior a la fecha de la compra", async () => {
    const { compra } = await base();
    const res = await compra({ fecha: "2026-10-10", vencimiento: "2026-10-05" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/vencimiento/i);
  });
});

describe("agenda de pagos", () => {
  beforeEach(resetDb);

  async function sembrar() {
    const b = await base();
    const mk = async (body: object, pagado = 0) => {
      const r = await (await b.compra({ ...body, ...(pagado ? { pago: { valor: pagado, metodo: "EFECTIVO" } } : {}) })).json();
      return r.purchase.id as number;
    };
    const vencida = await mk({ fecha: "2026-10-01", vencimiento: enDias(-5), nroFactura: "V-1" }); // saldo 10.000
    const hoy = await mk({ fecha: "2026-10-20", vencimiento: enDias(0), nroFactura: "H-1" }, 4000); // saldo 6.000
    const semana = await mk({ fecha: "2026-10-20", vencimiento: enDias(5), nroFactura: "S-1" });
    const mes = await mk({ fecha: "2026-10-20", vencimiento: enDias(20), nroFactura: "M-1" });
    const luego = await mk({ fecha: "2026-10-20", vencimiento: enDias(60), nroFactura: "L-1" });
    await mk({ fecha: "2026-10-20", vencimiento: enDias(3), nroFactura: "PAG-1" }, 10_000); // pagada: no entra
    const anulada = await mk({ fecha: "2026-10-20", vencimiento: enDias(2), nroFactura: "AN-1" });
    await db.purchase.update({ where: { id: anulada }, data: { estado: "ANULADA" } });
    return { ...b, ids: { vencida, hoy, semana, mes, luego } };
  }

  it("agrupa por urgencia y suma saldos; ignora pagadas y anuladas", async () => {
    const { ids } = await sembrar();
    const a = await agendaPagos(HOY);
    const grupo = (g: string) => a.items.filter((i) => i.grupo === g).map((i) => i.id);
    expect(grupo("VENCIDA")).toEqual([ids.vencida]);
    expect(grupo("HOY")).toEqual([ids.hoy]);
    expect(grupo("SEMANA")).toEqual([ids.semana]);
    expect(grupo("MES")).toEqual([ids.mes]);
    expect(grupo("LUEGO")).toEqual([ids.luego]);
    expect(a.items).toHaveLength(5);
    expect(a.totales).toMatchObject({ VENCIDA: 10_000, HOY: 6_000, SEMANA: 10_000, MES: 10_000, LUEGO: 10_000, total: 46_000 });
    expect(a.items.find((i) => i.id === ids.hoy)).toMatchObject({ saldo: 6_000, proveedor: "Papelera Central", nroFactura: "H-1" });
  });

  it("ordena por vencimiento y calcula los días de atraso o de espera", async () => {
    await sembrar();
    const a = await agendaPagos(HOY);
    const venc = a.items.map((i) => i.vencimiento);
    expect([...venc].sort()).toEqual(venc);
    expect(a.items[0].dias).toBe(-5);
    expect(a.items.find((i) => i.grupo === "HOY")!.dias).toBe(0);
  });

  it("una compra antigua sin vencimiento se trata como fecha + 30 días", async () => {
    const { compra } = await base();
    const { purchase } = await (await compra({ fecha: "2026-09-01" })).json();
    await db.purchase.update({ where: { id: purchase.id }, data: { vencimiento: null } });
    const a = await agendaPagos(HOY);
    expect(a.items[0]).toMatchObject({ id: purchase.id, vencimiento: "2026-10-01", grupo: "VENCIDA", dias: -27 });
  });

  it("el endpoint exige sesión y devuelve la agenda", async () => {
    const { cookie } = await sembrar();
    expect((await agendaApi(peticion("/api/purchases/agenda"))).status).toBe(401);
    const res = await agendaApi(peticion("/api/purchases/agenda", { cookie }));
    expect(res.status).toBe(200);
    expect((await res.json()).items.length).toBeGreaterThan(0);
  });
});
