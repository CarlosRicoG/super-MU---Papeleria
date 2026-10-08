import { beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { registrarMovimiento } from "@/modules/inventario/service";
import { crearUsuario, resetDb } from "./helpers";

async function nuevoProducto(stock = 0) {
  const cat = await db.category.findFirstOrThrow();
  return db.product.create({ data: { nombre: "Cuaderno", categoryId: cat.id, stockActual: stock } });
}

const mov = (productId: number, userId: number, extra: object = {}) => ({
  productId,
  userId,
  tipo: "ENTRADA" as const,
  motivo: "COMPRA",
  cantidad: 5,
  ...extra,
});

describe("registrarMovimiento", () => {
  beforeEach(resetDb);

  it("una ENTRADA suma al stock y deja su movimiento", async () => {
    const u = await crearUsuario("ADMIN");
    const p = await nuevoProducto(2);
    await db.$transaction((tx) => registrarMovimiento(tx, mov(p.id, u.id, { costoUnitario: 1200 })));
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stockActual).toBe(7);
    const m = await db.inventoryMovement.findFirstOrThrow({ where: { productId: p.id } });
    expect(m).toMatchObject({ tipo: "ENTRADA", motivo: "COMPRA", cantidad: 5, costoUnitario: 1200, userId: u.id });
  });

  it("una SALIDA resta del stock", async () => {
    const u = await crearUsuario("ADMIN");
    const p = await nuevoProducto(10);
    await db.$transaction((tx) => registrarMovimiento(tx, mov(p.id, u.id, { tipo: "SALIDA", motivo: "DANADO", cantidad: 4 })));
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stockActual).toBe(6);
  });

  it("rechaza una SALIDA mayor al stock (409) y no cambia nada", async () => {
    const u = await crearUsuario("ADMIN");
    const p = await nuevoProducto(3);
    const intento = db.$transaction((tx) => registrarMovimiento(tx, mov(p.id, u.id, { tipo: "SALIDA", cantidad: 4 })));
    await expect(intento).rejects.toMatchObject({ status: 409 });
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stockActual).toBe(3);
    expect(await db.inventoryMovement.count()).toBe(0);
  });

  it("permite stock negativo solo si se pide explícitamente", async () => {
    const u = await crearUsuario("ADMIN");
    const p = await nuevoProducto(1);
    await db.$transaction((tx) =>
      registrarMovimiento(tx, mov(p.id, u.id, { tipo: "SALIDA", cantidad: 3, permitirNegativo: true })),
    );
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stockActual).toBe(-2);
  });

  it("rechaza cantidades 0, negativas o decimales (400)", async () => {
    const u = await crearUsuario("ADMIN");
    const p = await nuevoProducto(5);
    for (const cantidad of [0, -1, 1.5, Number.NaN]) {
      const intento = db.$transaction((tx) => registrarMovimiento(tx, mov(p.id, u.id, { cantidad })));
      await expect(intento).rejects.toMatchObject({ status: 400 });
    }
  });

  it("404 si el producto no existe", async () => {
    const u = await crearUsuario("ADMIN");
    const intento = db.$transaction((tx) => registrarMovimiento(tx, mov(99999, u.id)));
    await expect(intento).rejects.toBeInstanceOf(ApiError);
    await expect(intento).rejects.toMatchObject({ status: 404 });
  });

  it("el stock siempre es igual a la suma de los movimientos", async () => {
    const u = await crearUsuario("ADMIN");
    const p = await nuevoProducto(0);
    const pasos: Array<["ENTRADA" | "SALIDA", number]> = [["ENTRADA", 20], ["SALIDA", 7], ["ENTRADA", 3], ["SALIDA", 10]];
    for (const [tipo, cantidad] of pasos) {
      await db.$transaction((tx) => registrarMovimiento(tx, mov(p.id, u.id, { tipo, cantidad })));
    }
    const movs = await db.inventoryMovement.findMany({ where: { productId: p.id } });
    const suma = movs.reduce((s, m) => s + (m.tipo === "ENTRADA" ? m.cantidad : -m.cantidad), 0);
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stockActual).toBe(suma);
    expect(suma).toBe(6);
  });
});
