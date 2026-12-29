import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ajustarConteoMasivo } from "@/modules/inventario/service";
import { conteoMasivoSchema } from "@/modules/inventario/schema";
import { crearUsuario, resetDb } from "./helpers";

async function crearProducto(o: { stockActual: number; precioCompra?: number }) {
  const cat = await db.category.findFirstOrThrow();
  return db.product.create({ data: { nombre: `P${Math.random()}`, categoryId: cat.id, precioCompra: o.precioCompra ?? 0, precioVenta: 5000, stockActual: o.stockActual } });
}

describe("conteo físico masivo", () => {
  beforeEach(resetDb);

  it("ajusta solo los que difieren y calcula el valor al costo", async () => {
    const u = await crearUsuario("ADMIN");
    const a = await crearProducto({ stockActual: 10, precioCompra: 1000 });
    const b = await crearProducto({ stockActual: 5, precioCompra: 200 });
    const r = await ajustarConteoMasivo(u.id, { observacion: "Conteo de prueba", items: [{ productId: a.id, stockContado: 7 }, { productId: b.id, stockContado: 5 }] });
    expect(r).toEqual({ ajustados: 1, unidades: -3, valor: -3000 });
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).stockActual).toBe(7);
    expect(await db.inventoryMovement.count({ where: { productId: b.id, motivo: { startsWith: "AJUSTE" } } })).toBe(0);
  });

  it("es todo o nada y rechaza repetidos", async () => {
    const u = await crearUsuario("ADMIN");
    const a = await crearProducto({ stockActual: 4 });
    await expect(ajustarConteoMasivo(u.id, { observacion: "Conteo", items: [{ productId: a.id, stockContado: 1 }, { productId: 999999, stockContado: 1 }] })).rejects.toThrow();
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).stockActual).toBe(4);
    await expect(ajustarConteoMasivo(u.id, { observacion: "Conteo", items: [{ productId: a.id, stockContado: 1 }, { productId: a.id, stockContado: 2 }] })).rejects.toThrow(/repetidos/);
  });

  it("valida la forma", () => {
    expect(conteoMasivoSchema.safeParse({ observacion: "ok!", items: [] }).success).toBe(false);
  });
});
