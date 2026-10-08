import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as alertas } from "@/app/api/inventory/alerts/route";
import { POST as ajustar } from "@/app/api/inventory/adjust/route";
import { GET as listar } from "@/app/api/inventory/movements/route";
import { registrarMovimiento } from "@/modules/inventario/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

async function contexto() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const cat = await db.category.findFirstOrThrow();
  const producto = (nombre: string, stock = 0, extra: object = {}) =>
    db.product.create({ data: { nombre, categoryId: cat.id, stockActual: 0, precioCompra: 1000, stockMinimo: 5, ...extra } }).then(async (p) => {
      if (stock > 0) await db.$transaction((tx) => registrarMovimiento(tx, { productId: p.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: stock, userId: admin.id }));
      return db.product.findUniqueOrThrow({ where: { id: p.id } });
    });
  const ajuste = (body: object) => ajustar(peticion("/api/inventory/adjust", { method: "POST", cookie, body }));
  const stockDe = async (id: number) => (await db.product.findUniqueOrThrow({ where: { id } })).stockActual;
  return { admin, cookie, producto, ajuste, stockDe };
}

describe("ajustes de inventario", () => {
  beforeEach(resetDb);

  it("una salida por daño baja el stock y deja movimiento y auditoría", async () => {
    const { producto, ajuste, stockDe, admin } = await contexto();
    const p = await producto("Cuaderno", 10);
    const res = await ajuste({ productId: p.id, tipo: "SALIDA", motivo: "DANADO", cantidad: 3, observacion: "Se mojaron con la lluvia" });
    expect(res.status).toBe(201);
    expect(await stockDe(p.id)).toBe(7);
    const m = await db.inventoryMovement.findFirstOrThrow({ where: { productId: p.id, motivo: "DANADO" } });
    expect(m).toMatchObject({ tipo: "SALIDA", cantidad: 3, userId: admin.id, observacion: "Se mojaron con la lluvia", costoUnitario: 1000 });
    expect(await db.auditLog.count({ where: { accion: "AJUSTE_INVENTARIO", entidadId: p.id } })).toBe(1);
  });

  it("una entrada por ajuste positivo sube el stock", async () => {
    const { producto, ajuste, stockDe } = await contexto();
    const p = await producto("Lápiz", 2);
    expect((await ajuste({ productId: p.id, tipo: "ENTRADA", motivo: "AJUSTE_POSITIVO", cantidad: 8, observacion: "Apareció una caja en la bodega" })).status).toBe(201);
    expect(await stockDe(p.id)).toBe(10);
  });

  it("exige observación y un motivo válido para el tipo (400)", async () => {
    const { producto, ajuste, stockDe } = await contexto();
    const p = await producto("Lápiz", 10);
    const base = { productId: p.id, tipo: "SALIDA", motivo: "PERDIDO", cantidad: 1 };
    expect((await ajuste({ ...base, observacion: "" })).status).toBe(400);
    expect((await ajuste({ ...base, observacion: "ab" })).status).toBe(400);
    expect((await ajuste({ ...base, observacion: "Faltante", motivo: "VENTA" })).status).toBe(400);
    expect((await ajuste({ ...base, observacion: "Faltante", tipo: "ENTRADA", motivo: "DANADO" })).status).toBe(400);
    expect((await ajuste({ ...base, observacion: "Faltante", cantidad: 0 })).status).toBe(400);
    expect((await ajuste({ ...base, observacion: "Faltante", cantidad: 1.5 })).status).toBe(400);
    expect(await stockDe(p.id)).toBe(10);
    expect(await db.inventoryMovement.count({ where: { motivo: "PERDIDO" } })).toBe(0);
  });

  it("una salida mayor al stock da 409 y no cambia nada; producto inexistente da 404", async () => {
    const { producto, ajuste, stockDe } = await contexto();
    const p = await producto("Lápiz", 2);
    const res = await ajuste({ productId: p.id, tipo: "SALIDA", motivo: "CONSUMO_INTERNO", cantidad: 5, observacion: "Uso en la oficina" });
    expect(res.status).toBe(409);
    expect(await stockDe(p.id)).toBe(2);
    expect((await ajuste({ productId: 99999, tipo: "SALIDA", motivo: "DANADO", cantidad: 1, observacion: "No existe" })).status).toBe(404);
  });

  it("conteo físico: ajusta el stock a lo contado, hacia abajo o hacia arriba", async () => {
    const { producto, ajuste, stockDe } = await contexto();
    const p = await producto("Resma", 10);

    const baja = await ajuste({ productId: p.id, stockContado: 7, observacion: "Conteo de fin de mes" });
    expect(baja.status).toBe(201);
    expect(await stockDe(p.id)).toBe(7);
    expect(await db.inventoryMovement.findFirst({ where: { motivo: "AJUSTE_NEGATIVO" } })).toMatchObject({ tipo: "SALIDA", cantidad: 3 });

    expect((await ajuste({ productId: p.id, stockContado: 12, observacion: "Conteo de fin de mes" })).status).toBe(201);
    expect(await stockDe(p.id)).toBe(12);
    expect(await db.inventoryMovement.findFirst({ where: { motivo: "AJUSTE_POSITIVO" } })).toMatchObject({ tipo: "ENTRADA", cantidad: 5 });

    expect((await ajuste({ productId: p.id, stockContado: 12, observacion: "Conteo repetido" })).status).toBe(400); // sin diferencia
    expect((await ajuste({ productId: p.id, stockContado: -1, observacion: "Conteo raro" })).status).toBe(400);
    expect((await ajuste({ productId: p.id, stockContado: 2.5, observacion: "Conteo raro" })).status).toBe(400);
    expect(await stockDe(p.id)).toBe(12);
  });

  it("el stock sigue siendo la suma de los movimientos después de varios ajustes", async () => {
    const { producto, ajuste, stockDe } = await contexto();
    const p = await producto("Marcador", 20);
    await ajuste({ productId: p.id, tipo: "SALIDA", motivo: "DANADO", cantidad: 4, observacion: "Secos" });
    await ajuste({ productId: p.id, stockContado: 9, observacion: "Conteo" });
    await ajuste({ productId: p.id, tipo: "ENTRADA", motivo: "AJUSTE_POSITIVO", cantidad: 2, observacion: "Sobrante" });
    const movs = await db.inventoryMovement.findMany({ where: { productId: p.id } });
    const neto = movs.reduce((s, m) => s + (m.tipo === "ENTRADA" ? m.cantidad : -m.cantidad), 0);
    expect(await stockDe(p.id)).toBe(neto);
    expect(neto).toBe(11);
  });

  it("sin permisos es 403 y sin sesión 401", async () => {
    const { producto } = await contexto();
    const p = await producto("Lápiz", 5);
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    const body = { productId: p.id, tipo: "SALIDA", motivo: "DANADO", cantidad: 1, observacion: "Prueba" };
    expect((await ajustar(peticion("/api/inventory/adjust", { method: "POST", cookie: limitado, body }))).status).toBe(403);
    expect((await ajustar(peticion("/api/inventory/adjust", { method: "POST", body }))).status).toBe(401);
  });
});

describe("historial de movimientos", () => {
  beforeEach(resetDb);

  it("filtra por producto, tipo, motivo, fechas y texto; más recientes primero; pagina", async () => {
    const { admin, cookie, producto } = await contexto();
    const a = await producto("Esfero azul", 0, { sku: "ESF-AZ" });
    const b = await producto("Regla 30 cm");
    const mov = (productId: number, tipo: "ENTRADA" | "SALIDA", motivo: string, cantidad: number, fecha: Date) =>
      db.inventoryMovement.create({ data: { productId, tipo, motivo, cantidad, userId: admin.id, fecha, costoUnitario: 500 } });
    await mov(a.id, "ENTRADA", "COMPRA", 50, new Date(2026, 8, 1, 9));
    await mov(a.id, "SALIDA", "VENTA", 2, new Date(2026, 8, 5, 10));
    await mov(a.id, "SALIDA", "DANADO", 1, new Date(2026, 8, 9, 11));
    await mov(b.id, "ENTRADA", "COMPRA", 10, new Date(2026, 8, 7, 12));

    const lista = async (qs: string) => (await (await listar(peticion(`/api/inventory/movements${qs}`, { cookie }))).json());
    const todos = await lista("");
    expect(todos.total).toBe(4);
    expect(todos.items.map((m: { motivo: string }) => m.motivo)).toEqual(["DANADO", "COMPRA", "VENTA", "COMPRA"]);
    expect(todos.items[0]).toMatchObject({ product: { nombre: "Esfero azul" }, user: { nombre: "Test ADMIN" } });

    expect((await lista(`?productId=${b.id}`)).total).toBe(1);
    expect((await lista("?tipo=SALIDA")).total).toBe(2);
    expect((await lista("?motivo=COMPRA")).total).toBe(2);
    expect((await lista("?q=esfero")).total).toBe(3);
    expect((await lista("?q=ESF-AZ")).total).toBe(3);
    expect((await lista("?desde=2026-09-05&hasta=2026-09-07")).total).toBe(2); // incluye los dos extremos
    expect((await lista("?desde=2026-09-09&hasta=2026-09-09")).total).toBe(1);
    const pag = await lista("?pageSize=3&page=2");
    expect(pag).toMatchObject({ total: 4, page: 2, pageSize: 3 });
    expect(pag.items).toHaveLength(1);
    expect((await listar(peticion("/api/inventory/movements?desde=ayer", { cookie }))).status).toBe(400);
    expect((await listar(peticion("/api/inventory/movements?tipo=OTRO", { cookie }))).status).toBe(400);
  });

  it("sin permisos es 403", async () => {
    await contexto();
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await listar(peticion("/api/inventory/movements", { cookie: limitado }))).status).toBe(403);
  });
});

describe("alertas de reposición", () => {
  beforeEach(resetDb);

  it("agrupa por proveedor, calcula lo sugerido y el costo estimado", async () => {
    const { cookie, producto } = await contexto();
    const prov = await db.supplier.create({ data: { nombre: "Papelera Central", whatsapp: "3001112233" } });
    const otro = await db.supplier.create({ data: { nombre: "Útiles del Sur" } });
    await producto("Agotado A", 0, { supplierId: prov.id, stockMinimo: 4, precioCompra: 2000 }); // sugiere 12
    await producto("Bajo B", 3, { supplierId: prov.id, stockMinimo: 5, precioCompra: 1000 }); // sugiere 12
    await producto("Bajo C", 1, { supplierId: otro.id, stockMinimo: 2, precioCompra: 500 }); // sugiere 5
    await producto("Huérfano", 0, { stockMinimo: 3, precioCompra: 100 }); // sin proveedor, sugiere 9
    await producto("Bien surtido", 50, { supplierId: prov.id, stockMinimo: 5 });
    await producto("Inactivo agotado", 0, { supplierId: prov.id, activo: false });

    const res = await alertas(peticion("/api/inventory/alerts", { cookie }));
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.resumen).toEqual({ agotados: 2, bajos: 2, productos: 4, proveedores: 2, sinProveedor: 1 });
    const central = data.grupos.find((g: { proveedor: { nombre: string } | null }) => g.proveedor?.nombre === "Papelera Central");
    expect(central.proveedor).toMatchObject({ whatsapp: "3001112233" });
    expect(central.productos.map((p: { nombre: string }) => p.nombre)).toEqual(["Agotado A", "Bajo B"]); // agotados primero
    expect(central.productos.map((p: { sugerido: number }) => p.sugerido)).toEqual([12, 12]);
    expect(central.totalEstimado).toBe(12 * 2000 + 12 * 1000);
    expect(data.grupos[data.grupos.length - 1].proveedor).toBeNull(); // "sin proveedor" siempre al final
    expect(data.grupos[data.grupos.length - 1].productos[0].sugerido).toBe(9);
    expect(data.grupos.flatMap((g: { productos: { nombre: string }[] }) => g.productos.map((p) => p.nombre))).not.toContain("Inactivo agotado");
  });

  it("sin alertas devuelve todo vacío y sin permisos es 403", async () => {
    const { cookie, producto } = await contexto();
    await producto("Bien surtido", 50);
    expect(await (await alertas(peticion("/api/inventory/alerts", { cookie }))).json()).toMatchObject({
      grupos: [], resumen: { agotados: 0, bajos: 0, productos: 0, proveedores: 0, sinProveedor: 0 },
    });
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await alertas(peticion("/api/inventory/alerts", { cookie: limitado }))).status).toBe(403);
  });
});
