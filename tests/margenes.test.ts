import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { aplicarPrecios, margenesEnRiesgo, precioParaMargen } from "@/modules/margenes/service";
import { crearUsuario, resetDb } from "./helpers";

async function producto(nombre: string, precioCompra: number, precioVenta: number) {
  const cat = await db.category.findFirstOrThrow();
  return db.product.create({ data: { nombre, categoryId: cat.id, precioCompra, precioVenta } });
}

describe("márgenes y precios", () => {
  beforeEach(resetDb);

  it("el precio sugerido redondea hacia arriba a la centena y alcanza el margen", () => {
    expect(precioParaMargen(1000, 30)).toBe(1500); // 1428,57 -> 1500
    const s = precioParaMargen(2300, 40);
    expect((s - 2300) / s).toBeGreaterThanOrEqual(0.4);
  });

  it("detecta venta bajo costo, margen bajo y costo que subió; ignora los sanos", async () => {
    const u = await crearUsuario("ADMIN");
    const bajo = await producto("Bajo costo", 1000, 900);
    const flaco = await producto("Margen bajo", 1000, 1200);
    const sano = await producto("Sano", 1000, 2000);
    const subio = await producto("Subió", 1000, 1500); // 33%: sano, pero su costo subió y queda cerca del objetivo
    const prov = await db.supplier.create({ data: { nombre: "Prov" } });
    for (const costo of [800, 1000]) {
      const c = await db.purchase.create({ data: { supplierId: prov.id, total: costo, userId: u.id } });
      await db.purchaseItem.create({ data: { purchaseId: c.id, productId: subio.id, cantidad: 1, precioUnitario: costo, subtotal: costo } });
    }
    const r = await margenesEnRiesgo(30);
    expect(r.filas.map((f) => [f.nombre, f.estado])).toEqual([["Bajo costo", "BAJO_COSTO"], ["Subió", "SUBIO_COSTO"], ["Margen bajo", "MARGEN_BAJO"]]);
    expect(r.bajoCosto).toBe(1);
    expect(r.filas.find((f) => f.id === subio.id)?.costoAnterior).toBe(800);
    expect(r.filas.some((f) => f.id === sano.id)).toBe(false);
    expect(bajo.id && flaco.id).toBeTruthy();
  });

  it("aplica solo subidas, todo o nada, con auditoría", async () => {
    const u = await crearUsuario("ADMIN");
    const a = await producto("A", 1000, 900);
    const b = await producto("B", 500, 600);
    await expect(aplicarPrecios(u.id, [{ productId: a.id, precioVenta: 1500 }, { productId: b.id, precioVenta: 500 }])).rejects.toThrow(/mayor/);
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).precioVenta).toBe(900);
    await aplicarPrecios(u.id, [{ productId: a.id, precioVenta: 1500 }]);
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).precioVenta).toBe(1500);
    expect(await db.auditLog.count({ where: { accion: "PRODUCTO_ACTUALIZADO", entidadId: a.id } })).toBe(1);
  });

  it("rechaza un objetivo fuera de rango", async () => {
    await expect(margenesEnRiesgo(95)).rejects.toThrow(/entre 1 y 90/);
  });
});
