import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { sinCostos } from "@/lib/costos";
import { GET as productos } from "@/app/api/products/route";
import { GET as lookup } from "@/app/api/products/lookup/route";
import { POST as anular } from "@/app/api/sales/[id]/void/route";
import { GET as detalle } from "@/app/api/sales/[id]/route";
import { POST as vender } from "@/app/api/sales/route";
import { GET as reporte } from "@/app/api/reports/[tipo]/route";
import { abrirCaja } from "@/modules/caja/service";
import { registrarMovimiento } from "@/modules/inventario/service";
import { listarRoles } from "@/modules/usuarios/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function escenario() {
  const admin = await crearUsuario("ADMIN", "admin@test.com");
  const cajero = await crearUsuario("CAJERO", "cajero@test.com");
  const cookie = await cookieDe(cajero);
  const cat = await db.category.findFirstOrThrow();
  const p = await db.product.create({ data: { nombre: "Cuaderno", categoryId: cat.id, precioCompra: 1000, precioVenta: 2000, sku: "CUA1" } });
  await db.$transaction((tx) => registrarMovimiento(tx, { productId: p.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: 50, userId: admin.id }));
  await abrirCaja(cajero.id, 50_000);
  const venta = (descuento: number) =>
    vender(peticion("/api/sales", { method: "POST", cookie, body: { items: [{ productId: p.id, cantidad: 10 }], descuento, pagos: [{ metodo: "EFECTIVO", valor: 20_000 - descuento }] } }));
  return { admin, cajero, cookie, p, venta };
}

describe("rol CAJERO", () => {
  beforeEach(resetDb);

  it("puede vender y el descuento manual tiene tope de 10 %", async () => {
    const { venta } = await escenario();
    expect((await venta(2_000)).status).toBe(201); // 10 % exacto de 20.000
    const r = await venta(2_001);
    expect(r.status).toBe(403);
    expect((await r.json()).error).toMatch(/10%/);
  });

  it("un administrador sí puede dar más descuento", async () => {
    const { admin, p } = await escenario();
    await abrirCaja(admin.id, 1000);
    const cookie = await cookieDe(admin);
    const r = await vender(peticion("/api/sales", { method: "POST", cookie, body: { items: [{ productId: p.id, cantidad: 10 }], descuento: 8_000, pagos: [{ metodo: "EFECTIVO", valor: 12_000 }] } }));
    expect(r.status).toBe(201);
  });

  it("no ve costos ni ganancias en ventas ni en productos", async () => {
    const { venta, cookie, p } = await escenario();
    const creada = await (await venta(0)).json();
    expect(JSON.stringify(creada)).not.toMatch(/ganancia|costoUnitario|precioCompra/);
    const det = await (await detalle(peticion(`/api/sales/${creada.sale.id}`, { cookie }), ctx(creada.sale.id))).json();
    expect(JSON.stringify(det)).not.toMatch(/ganancia|costoUnitario|precioCompra/);
    const lista = await (await productos(peticion("/api/products?pageSize=5", { cookie }))).json();
    expect(lista.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(lista)).not.toMatch(/precioCompra|margenPct|valorInventario|gananciaUnidad/);
    const l = await (await lookup(peticion("/api/products/lookup?code=CUA1", { cookie }))).json();
    expect(l.product.id).toBe(p.id);
    expect(JSON.stringify(l)).not.toMatch(/precioCompra/);
  });

  it("no puede anular ventas ni ver reportes", async () => {
    const { venta, cookie } = await escenario();
    const creada = await (await venta(0)).json();
    expect((await anular(peticion(`/api/sales/${creada.sale.id}/void`, { method: "POST", cookie, body: { motivo: "Me equivoqué" } }), ctx(creada.sale.id))).status).toBe(403);
    expect((await reporte(peticion("/api/reports/ventas", { cookie }), { params: Promise.resolve({ tipo: "ventas" }) })).status).toBe(403);
  });

  it("el administrador sigue viendo los costos", async () => {
    const { admin } = await escenario();
    const lista = await (await productos(peticion("/api/products?pageSize=5", { cookie: await cookieDe(admin) }))).json();
    expect(JSON.stringify(lista)).toMatch(/precioCompra/);
  });

  it("listarRoles crea los roles que falten en una base antigua", async () => {
    await db.role.deleteMany({ where: { nombre: "CAJERO" } });
    expect((await listarRoles()).map((r) => r.nombre)).toContain("CAJERO");
  });

  it("sinCostos limpia a cualquier profundidad y respeta las fechas", () => {
    const f = new Date();
    expect(sinCostos({ a: 1, ganancia: 5, items: [{ costoUnitario: 3, n: 2, fecha: f }] })).toEqual({ a: 1, items: [{ n: 2, fecha: f }] });
  });
});
