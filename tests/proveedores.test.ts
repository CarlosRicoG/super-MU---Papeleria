import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listar, POST as crear } from "@/app/api/suppliers/route";
import { GET as detalle, PATCH as actualizar } from "@/app/api/suppliers/[id]/route";
import { resumenProveedores } from "@/modules/proveedores/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const nuevo = (body: object) => crear(peticion("/api/suppliers", { method: "POST", cookie, body }));
  const lista = async (qs = "") => (await listar(peticion(`/api/suppliers${qs}`, { cookie }))).json();
  return { admin, cookie, nuevo, lista };
}

async function compra(supplierId: number, userId: number, total: number, pagado: number, estado = "CONFIRMADA") {
  const producto =
    (await db.product.findFirst()) ??
    (await db.product.create({ data: { nombre: "Producto base", categoryId: (await db.category.findFirstOrThrow()).id } }));
  return db.purchase.create({
    data: {
      supplierId, userId, total, pagado, estado,
      estadoPago: pagado >= total ? "PAGADA" : pagado > 0 ? "PARCIAL" : "PENDIENTE",
      items: { create: [{ productId: producto.id, cantidad: 1, precioUnitario: total, subtotal: total }] },
    },
  });
}

describe("proveedores: permisos y validación", () => {
  beforeEach(resetDb);

  it("401 sin sesión y 403 sin permisos; el administrador sí entra", async () => {
    const limitado = await crearUsuario("LIMITADO");
    const { cookie } = await contexto();
    expect((await listar(peticion("/api/suppliers"))).status).toBe(401);
    expect((await listar(peticion("/api/suppliers", { cookie: await cookieDe(limitado) }))).status).toBe(403);
    expect((await crear(peticion("/api/suppliers", { method: "POST", cookie: await cookieDe(limitado), body: { nombre: "X Y" } }))).status).toBe(403);
    expect((await listar(peticion("/api/suppliers", { cookie }))).status).toBe(200);
  });

  it("crea un proveedor; opcionales vacíos quedan en null", async () => {
    const { nuevo } = await contexto();
    const res = await nuevo({ nombre: "  Papelera Central ", empresa: "Papelera Central S.A.S.", nit: "900.123.456-7", telefono: "3001234567", whatsapp: "", correo: "", contacto: "Marta" });
    expect(res.status).toBe(201);
    const { supplier } = await res.json();
    expect(supplier).toMatchObject({ nombre: "Papelera Central", nit: "900.123.456-7", whatsapp: null, correo: null, activo: true });
  });

  it("rechaza nombre repetido (sin importar mayúsculas/espacios) y NIT repetido con 409", async () => {
    const { nuevo } = await contexto();
    await nuevo({ nombre: "Papelera Central", nit: "900.1" });
    expect((await nuevo({ nombre: "  PAPELERA central " })).status).toBe(409);
    expect((await nuevo({ nombre: "Otra Empresa", nit: " 900.1 " })).status).toBe(409);
    expect((await nuevo({ nombre: "Otra Empresa", nit: "900.2" })).status).toBe(201);
  });

  it("valida con 400: nombre corto, correo inválido, teléfono con letras", async () => {
    const { nuevo } = await contexto();
    expect((await nuevo({ nombre: "A" })).status).toBe(400);
    expect((await nuevo({ nombre: "Buen Nombre", correo: "no-es-correo" })).status).toBe(400);
    expect((await nuevo({ nombre: "Buen Nombre", telefono: "llamar mañana" })).status).toBe(400);
  });
});

describe("proveedores: listado con saldo", () => {
  beforeEach(resetDb);

  it("calcula total comprado y saldo pendiente ignorando compras anuladas", async () => {
    const { admin, nuevo, lista } = await contexto();
    const cat = await db.category.findFirstOrThrow();
    const a = (await (await nuevo({ nombre: "Proveedor Alfa" })).json()).supplier;
    await nuevo({ nombre: "Proveedor Beta" });
    await db.product.create({ data: { nombre: "Producto uno", categoryId: cat.id, supplierId: a.id } });
    await compra(a.id, admin.id, 100_000, 40_000);
    await compra(a.id, admin.id, 50_000, 50_000);
    await compra(a.id, admin.id, 999_000, 0, "ANULADA");

    const { items, total } = await lista();
    expect(total).toBe(2);
    const alfa = items.find((p: { nombre: string }) => p.nombre === "Proveedor Alfa");
    expect(alfa).toMatchObject({ totalComprado: 150_000, saldoPendiente: 60_000, comprasPendientes: 1, productos: 1 });
    const beta = items.find((p: { nombre: string }) => p.nombre === "Proveedor Beta");
    expect(beta).toMatchObject({ totalComprado: 0, saldoPendiente: 0, productos: 0 });
  });

  it("busca por nombre, empresa o NIT; filtra por estado; pagina", async () => {
    const { cookie, nuevo, lista } = await contexto();
    await nuevo({ nombre: "Alfa Papeles", empresa: "Alfa S.A.S.", nit: "111" });
    await nuevo({ nombre: "Beta Útiles", nit: "222" });
    const gamma = (await (await nuevo({ nombre: "Gamma Arte" })).json()).supplier;
    await actualizar(peticion(`/api/suppliers/${gamma.id}`, { method: "PATCH", cookie, body: { activo: false } }), ctx(gamma.id));

    expect((await lista("?q=alfa")).total).toBe(1);
    expect((await lista("?q=S.A.S")).total).toBe(1);
    expect((await lista("?q=222")).items[0].nombre).toBe("Beta Útiles");
    expect((await lista()).total).toBe(2); // por defecto solo activos
    expect((await lista("?estado=inactivo")).total).toBe(1);
    expect((await lista("?estado=todos")).total).toBe(3);
    const pag = await lista("?estado=todos&pageSize=2&page=2");
    expect(pag).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(pag.items).toHaveLength(1);
  });
});

describe("proveedores: resumen general", () => {
  beforeEach(resetDb);

  it("cuenta activos y suma la deuda de todos los proveedores", async () => {
    const { admin, nuevo } = await contexto();
    const a = (await (await nuevo({ nombre: "Proveedor Alfa" })).json()).supplier;
    const b = (await (await nuevo({ nombre: "Proveedor Beta" })).json()).supplier;
    await nuevo({ nombre: "Proveedor Gamma" });
    await db.supplier.update({ where: { id: b.id }, data: { activo: false } });
    await compra(a.id, admin.id, 100_000, 25_000);
    await compra(b.id, admin.id, 40_000, 0);
    await compra(a.id, admin.id, 70_000, 70_000);
    await compra(a.id, admin.id, 500_000, 0, "ANULADA");
    expect(await resumenProveedores()).toEqual({ activos: 2, saldoPendiente: 115_000, proveedoresConSaldo: 2 });
  });
});

describe("proveedores: detalle y edición", () => {
  beforeEach(resetDb);

  it("el detalle trae compras recientes, productos que suministra y saldo", async () => {
    const { admin, cookie, nuevo } = await contexto();
    const cat = await db.category.findFirstOrThrow();
    const s = (await (await nuevo({ nombre: "Proveedor Alfa" })).json()).supplier;
    for (let i = 1; i <= 3; i++) await db.product.create({ data: { nombre: `Producto ${i}`, categoryId: cat.id, supplierId: s.id, stockActual: i } });
    for (let i = 1; i <= 12; i++) await compra(s.id, admin.id, 10_000 * i, i % 2 === 0 ? 10_000 * i : 0);

    const res = await detalle(peticion(`/api/suppliers/${s.id}`, { cookie }), ctx(s.id));
    expect(res.status).toBe(200);
    const { supplier } = await res.json();
    expect(supplier.compras).toHaveLength(10); // solo las 10 más recientes
    expect(supplier.compras[0].id).toBeGreaterThan(supplier.compras[9].id);
    expect(supplier.productosSuministra).toHaveLength(3);
    expect(supplier.totalComprado).toBe(10_000 * 78);
    expect(supplier.saldoPendiente).toBe([1, 3, 5, 7, 9, 11].reduce((a, i) => a + 10_000 * i, 0));
  });

  it("edita y desactiva sin borrar; el nombre no puede chocar con otro proveedor", async () => {
    const { cookie, nuevo } = await contexto();
    const a = (await (await nuevo({ nombre: "Proveedor Alfa" })).json()).supplier;
    await nuevo({ nombre: "Proveedor Beta" });
    const edit = await actualizar(peticion(`/api/suppliers/${a.id}`, { method: "PATCH", cookie, body: { telefono: "3109998877", contacto: "Luisa" } }), ctx(a.id));
    expect((await edit.json()).supplier).toMatchObject({ telefono: "3109998877", contacto: "Luisa" });
    const choque = await actualizar(peticion(`/api/suppliers/${a.id}`, { method: "PATCH", cookie, body: { nombre: "proveedor beta" } }), ctx(a.id));
    expect(choque.status).toBe(409);
    const propio = await actualizar(peticion(`/api/suppliers/${a.id}`, { method: "PATCH", cookie, body: { nombre: " proveedor ALFA " } }), ctx(a.id));
    expect(propio.status).toBe(200);
    const off = await actualizar(peticion(`/api/suppliers/${a.id}`, { method: "PATCH", cookie, body: { activo: false } }), ctx(a.id));
    expect((await off.json()).supplier.activo).toBe(false);
    expect(await db.supplier.findUnique({ where: { id: a.id } })).not.toBeNull();
  });

  it("400 con id inválido o cuerpo vacío, 404 si no existe", async () => {
    const { cookie } = await contexto();
    expect((await detalle(peticion("/api/suppliers/abc", { cookie }), ctx("abc"))).status).toBe(400);
    expect((await detalle(peticion("/api/suppliers/99999", { cookie }), ctx(99999))).status).toBe(404);
    expect((await actualizar(peticion("/api/suppliers/99999", { method: "PATCH", cookie, body: { activo: true } }), ctx(99999))).status).toBe(404);
    const s = await db.supplier.create({ data: { nombre: "Proveedor Gamma" } });
    expect((await actualizar(peticion(`/api/suppliers/${s.id}`, { method: "PATCH", cookie, body: {} }), ctx(s.id))).status).toBe(400);
  });
});
