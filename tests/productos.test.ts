import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listar, POST as crear } from "@/app/api/products/route";
import { GET as detalle, PATCH as actualizar } from "@/app/api/products/[id]/route";
import { calcularProducto, resumenProductos } from "@/modules/productos/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto() {
  const inv = await crearUsuario("ADMIN");
  const cookie = await cookieDe(inv);
  const categoria = await db.category.findFirstOrThrow({ where: { nombre: "Cuadernos" } });
  const nuevo = (body: object) => crear(peticion("/api/products", { method: "POST", cookie, body }));
  const base = { nombre: "Cuaderno 100h", categoryId: categoria.id, precioCompra: 10000, precioVenta: 15000 };
  return { inv, cookie, categoria, nuevo, base };
}

describe("cálculos del producto", () => {
  it("ganancia, margen, valor de inventario y estado de stock", () => {
    const p = { precioCompra: 10000, precioVenta: 15000, stockActual: 4, stockMinimo: 5 };
    expect(calcularProducto(p)).toEqual({ gananciaUnidad: 5000, margenPct: 33.3, valorInventario: 40000, estadoStock: "BAJO" });
    expect(calcularProducto({ ...p, stockActual: 0 }).estadoStock).toBe("AGOTADO");
    expect(calcularProducto({ ...p, stockActual: 5 }).estadoStock).toBe("BAJO");
    expect(calcularProducto({ ...p, stockActual: 6 }).estadoStock).toBe("DISPONIBLE");
    expect(calcularProducto({ ...p, precioVenta: 0 }).margenPct).toBe(0);
  });
});

describe("resumen del catálogo", () => {
  beforeEach(resetDb);

  it("cuenta activos, agotados, stock bajo y valor del inventario (ignora inactivos)", async () => {
    const { nuevo, base } = await contexto();
    await nuevo({ ...base, nombre: "Disponible", stockInicial: 10, stockMinimo: 2 }); // valor 100000
    await nuevo({ ...base, nombre: "Bajo", stockInicial: 2, stockMinimo: 2 }); // valor 20000
    await nuevo({ ...base, nombre: "Agotado", stockInicial: 0, stockMinimo: 2 });
    const off = await (await nuevo({ ...base, nombre: "Inactivo", stockInicial: 50 })).json();
    await db.product.update({ where: { id: off.product.id }, data: { activo: false } });
    expect(await resumenProductos()).toEqual({ total: 3, agotados: 1, bajos: 1, valorInventario: 120000 });
  });
});

describe("crear producto", () => {
  beforeEach(resetDb);

  it("crea con stock inicial como movimiento INVENTARIO_INICIAL", async () => {
    const { nuevo, base } = await contexto();
    const res = await nuevo({ ...base, stockInicial: 12, stockMinimo: 5 });
    expect(res.status).toBe(201);
    const { product } = await res.json();
    expect(product).toMatchObject({ stockActual: 12, estadoStock: "DISPONIBLE", gananciaUnidad: 5000, valorInventario: 120000 });
    const movs = await db.inventoryMovement.findMany({ where: { productId: product.id } });
    expect(movs).toHaveLength(1);
    expect(movs[0]).toMatchObject({ tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: 12, costoUnitario: 10000 });
  });

  it("sin stock inicial no crea movimientos", async () => {
    const { nuevo, base } = await contexto();
    const { product } = await (await nuevo(base)).json();
    expect(product.stockActual).toBe(0);
    expect(await db.inventoryMovement.count()).toBe(0);
  });

  it("SKU y código de barras repetidos (sin importar mayúsculas/espacios) dan 409", async () => {
    const { nuevo, base } = await contexto();
    expect((await nuevo({ ...base, sku: "cua-100", barcode: "7701234567890" })).status).toBe(201);
    expect((await nuevo({ ...base, sku: "  CUA-100 " })).status).toBe(409);
    expect((await nuevo({ ...base, barcode: " 7701234567890 " })).status).toBe(409);
  });

  it("SKU y barcode vacíos se guardan como null y se permiten varios", async () => {
    const { nuevo, base } = await contexto();
    const a = await (await nuevo({ ...base, sku: "", barcode: "  " })).json();
    const b = await (await nuevo({ ...base, nombre: "Otro" })).json();
    expect(a.product.sku).toBeNull();
    expect(a.product.barcode).toBeNull();
    expect(b.product.id).not.toBe(a.product.id);
  });

  it("rechaza datos inválidos con 400 (nunca 500)", async () => {
    const { nuevo, base, categoria } = await contexto();
    await db.category.update({ where: { id: categoria.id }, data: { activo: false } });
    const casos: Array<[string, object]> = [
      ["nombre vacío", { ...base, nombre: " " }],
      ["precio negativo", { ...base, precioVenta: -1 }],
      ["precio decimal", { ...base, precioVenta: 10.5 }],
      ["precio enorme", { ...base, precioVenta: 3_000_000_000 }],
      ["stock negativo", { ...base, stockInicial: -3 }],
      ["tipo desconocido", { ...base, tipo: "OTRO" }],
      ["categoría inactiva", base],
      ["categoría inexistente", { ...base, categoryId: 99999 }],
    ];
    for (const [nombre, body] of casos) {
      const res = await nuevo(body);
      expect(res.status, nombre).toBe(400);
    }
  });
});

describe("editar producto", () => {
  beforeEach(resetDb);

  it("cambia datos y no permite editar el stock directamente", async () => {
    const { cookie, nuevo, base } = await contexto();
    const { product } = await (await nuevo({ ...base, stockInicial: 8 })).json();

    const ok = await actualizar(
      peticion(`/api/products/${product.id}`, { method: "PATCH", cookie, body: { nombre: "Cuaderno 200h", precioVenta: 18000 } }),
      ctx(product.id),
    );
    expect(ok.status).toBe(200);
    expect((await ok.json()).product).toMatchObject({ nombre: "Cuaderno 200h", precioVenta: 18000, stockActual: 8 });

    for (const campo of ["stockActual", "stockInicial"]) {
      const res = await actualizar(
        peticion(`/api/products/${product.id}`, { method: "PATCH", cookie, body: { [campo]: 99 } }),
        ctx(product.id),
      );
      expect(res.status, campo).toBe(400);
    }
    expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stockActual).toBe(8);
  });

  it("desactiva y reactiva sin borrar", async () => {
    const { cookie, nuevo, base } = await contexto();
    const { product } = await (await nuevo(base)).json();
    const off = await actualizar(peticion(`/api/products/${product.id}`, { method: "PATCH", cookie, body: { activo: false } }), ctx(product.id));
    expect((await off.json()).product.activo).toBe(false);
    const on = await actualizar(peticion(`/api/products/${product.id}`, { method: "PATCH", cookie, body: { activo: true } }), ctx(product.id));
    expect((await on.json()).product.activo).toBe(true);
  });

  it("SKU: choca con otro producto (409) pero puede repetir el suyo", async () => {
    const { cookie, nuevo, base } = await contexto();
    const a = await (await nuevo({ ...base, sku: "A-1" })).json();
    const b = await (await nuevo({ ...base, nombre: "Producto B", sku: "B-1" })).json();
    const choque = await actualizar(peticion(`/api/products/${b.product.id}`, { method: "PATCH", cookie, body: { sku: "a-1" } }), ctx(b.product.id));
    expect(choque.status).toBe(409);
    const propio = await actualizar(peticion(`/api/products/${a.product.id}`, { method: "PATCH", cookie, body: { sku: " a-1 " } }), ctx(a.product.id));
    expect(propio.status).toBe(200);
  });

  it("400 con id inválido, 404 si no existe", async () => {
    const { cookie } = await contexto();
    expect((await actualizar(peticion("/api/products/abc", { method: "PATCH", cookie, body: { activo: true } }), ctx("abc"))).status).toBe(400);
    expect((await actualizar(peticion("/api/products/99999", { method: "PATCH", cookie, body: { activo: true } }), ctx(99999))).status).toBe(404);
    expect((await detalle(peticion("/api/products/99999", { cookie }), ctx(99999))).status).toBe(404);
  });
});

describe("listado y permisos", () => {
  beforeEach(resetDb);

  it("busca por nombre, SKU y barcode, y filtra por categoría, tipo y estado", async () => {
    const { cookie, nuevo, base, categoria } = await contexto();
    const oficina = await db.category.findFirstOrThrow({ where: { nombre: "Oficina" } });
    await nuevo({ ...base, nombre: "Cuaderno Norma", sku: "NOR-1", barcode: "111" });
    await nuevo({ ...base, nombre: "Grapadora", categoryId: oficina.id, sku: "GRA-1", barcode: "222" });
    await nuevo({ ...base, nombre: "Papel bond", tipo: "INSUMO", barcode: "333" });
    const inactivo = await (await nuevo({ ...base, nombre: "Descontinuado" })).json();
    await db.product.update({ where: { id: inactivo.product.id }, data: { activo: false } });

    const lista = async (qs: string) => (await (await listar(peticion(`/api/products${qs}`, { cookie }))).json());
    expect((await lista("")).total).toBe(3);
    expect((await lista("?q=norma")).items.map((p: { nombre: string }) => p.nombre)).toEqual(["Cuaderno Norma"]);
    expect((await lista("?q=gra-1")).total).toBe(1);
    expect((await lista("?q=333")).total).toBe(1);
    expect((await lista(`?categoryId=${oficina.id}`)).total).toBe(1);
    expect((await lista("?tipo=INSUMO")).total).toBe(1);
    expect((await lista("?estado=inactivo")).total).toBe(1);
    expect((await lista("?estado=todos")).total).toBe(4);
    expect(categoria.id).toBeGreaterThan(0);
  });

  it("filtra por estado de stock y ordena por nombre, stock o precio", async () => {
    const { cookie, nuevo, base } = await contexto();
    await nuevo({ ...base, nombre: "Producto A", stockInicial: 10, stockMinimo: 2, precioVenta: 3000 });
    await nuevo({ ...base, nombre: "Producto B", stockInicial: 2, stockMinimo: 2, precioVenta: 1000 });
    await nuevo({ ...base, nombre: "Producto C", stockInicial: 0, stockMinimo: 2, precioVenta: 2000 });

    const nombres = async (qs: string) =>
      ((await (await listar(peticion(`/api/products${qs}`, { cookie }))).json()).items as { nombre: string }[]).map((p) => p.nombre);

    expect(await nombres("?stock=DISPONIBLE")).toEqual(["Producto A"]);
    expect(await nombres("?stock=BAJO")).toEqual(["Producto B"]);
    expect(await nombres("?stock=AGOTADO")).toEqual(["Producto C"]);
    expect(await nombres("")).toEqual(["Producto A", "Producto B", "Producto C"]);
    expect(await nombres("?orden=precio&dir=desc")).toEqual(["Producto A", "Producto C", "Producto B"]);
    expect(await nombres("?orden=stock&dir=asc")).toEqual(["Producto C", "Producto B", "Producto A"]);
    expect((await listar(peticion("/api/products?orden=margen", { cookie }))).status).toBe(400);
    expect((await listar(peticion("/api/products?stock=NADA", { cookie }))).status).toBe(400);
  });

  it("pagina los resultados", async () => {
    const { cookie, nuevo, base } = await contexto();
    for (let i = 1; i <= 5; i++) await nuevo({ ...base, nombre: `Producto ${i}` });
    const res = await (await listar(peticion("/api/products?pageSize=2&page=3", { cookie }))).json();
    expect(res).toMatchObject({ total: 5, page: 3, pageSize: 2 });
    expect(res.items).toHaveLength(1);
  });

  it("un usuario sin permisos no puede ver, crear ni editar; sin sesión es 401", async () => {
    const { nuevo, base } = await contexto();
    const { product } = await (await nuevo(base)).json();
    const sinPermisos = await crearUsuario("LIMITADO");
    const cookie = await cookieDe(sinPermisos);
    expect((await listar(peticion("/api/products"))).status).toBe(401);
    expect((await listar(peticion("/api/products", { cookie }))).status).toBe(403);
    expect((await detalle(peticion(`/api/products/${product.id}`, { cookie }), ctx(product.id))).status).toBe(403);
    expect((await crear(peticion("/api/products", { method: "POST", cookie, body: base }))).status).toBe(403);
    const edit = await actualizar(peticion(`/api/products/${product.id}`, { method: "PATCH", cookie, body: { activo: false } }), ctx(product.id));
    expect(edit.status).toBe(403);
  });
});
