import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ordenDeCompra, parsearCantidades } from "@/modules/compras/orden";
import { resetDb } from "./helpers";

const HOY = new Date(2026, 9, 28, 10, 0, 0);

async function sembrar() {
  const cat = await db.category.findFirstOrThrow();
  const prov = await db.supplier.create({ data: { nombre: "Papelera Central", empresa: "Central SAS", nit: "900.123.456-1", telefono: "3001234567", direccion: "Cra 50 # 10-20", contacto: "Marta" } });
  const otro = await db.supplier.create({ data: { nombre: "Otro proveedor" } });
  const mk = (nombre: string, stockActual: number, stockMinimo: number, precioCompra: number, supplierId: number | null, extra: object = {}) =>
    db.product.create({ data: { nombre, categoryId: cat.id, stockActual, stockMinimo, precioCompra, precioVenta: precioCompra * 2, supplierId, ...extra } });
  const lapiz = await mk("Lápiz HB", 0, 10, 300, prov.id); // sugerido 30
  const cuaderno = await mk("Cuaderno", 2, 5, 2000, prov.id); // sugerido 13
  await mk("Borrador", 50, 5, 500, prov.id); // no hace falta
  await mk("Regla inactiva", 0, 5, 800, prov.id, { activo: false });
  await mk("Marcador", 0, 4, 1500, otro.id);
  return { prov, otro, lapiz, cuaderno };
}

describe("orden de compra", () => {
  beforeEach(resetDb);

  it("arma la orden con lo que falta de un proveedor, cantidades sugeridas y total", async () => {
    const { prov } = await sembrar();
    const o = await ordenDeCompra(prov.id, undefined, HOY);
    expect(o.proveedor).toMatchObject({ nombre: "Papelera Central", nit: "900.123.456-1", contacto: "Marta", direccion: "Cra 50 # 10-20" });
    expect(o.lineas.map((l) => [l.nombre, l.cantidad, l.costoUnitario, l.subtotal])).toEqual([
      ["Lápiz HB", 30, 300, 9000],
      ["Cuaderno", 13, 2000, 26000],
    ]);
    expect(o.total).toBe(35_000);
    expect(o.numero).toBe(`OC-20261028-${prov.id}`);
    expect(o.fecha).toBe("2026-10-28");
  });

  it("permite ajustar cantidades y quitar líneas con cantidad 0, ignorando productos ajenos", async () => {
    const { prov, lapiz, cuaderno, otro } = await sembrar();
    const ajeno = await db.product.findFirstOrThrow({ where: { supplierId: otro.id } });
    const o = await ordenDeCompra(prov.id, parsearCantidades(`${lapiz.id}:50,${cuaderno.id}:0,${ajeno.id}:9`), HOY);
    expect(o.lineas.map((l) => [l.nombre, l.cantidad])).toEqual([["Lápiz HB", 50]]);
    expect(o.total).toBe(50 * 300);
  });

  it("un proveedor sin faltantes devuelve la orden vacía; uno inexistente, error 404", async () => {
    const { otro } = await sembrar();
    await db.product.updateMany({ where: { supplierId: otro.id }, data: { stockActual: 100 } });
    const o = await ordenDeCompra(otro.id, undefined, HOY);
    expect(o.lineas).toEqual([]);
    expect(o.total).toBe(0);
    await expect(ordenDeCompra(999_999, undefined, HOY)).rejects.toMatchObject({ status: 404 });
  });

  it("parsearCantidades ignora basura y valores inválidos", () => {
    expect(parsearCantidades("1:5,2:0,x:3,4:-1,5:abc,6")).toEqual(new Map([[1, 5], [2, 0]]));
    expect(parsearCantidades(undefined)).toBeUndefined();
    expect(parsearCantidades("")).toBeUndefined();
  });
});
