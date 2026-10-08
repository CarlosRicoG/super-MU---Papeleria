import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listar, POST as crear } from "@/app/api/categories/route";
import { PATCH as actualizar } from "@/app/api/categories/[id]/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

describe("categorías", () => {
  beforeEach(resetDb);

  it("permisos: 401 sin sesión, 403 sin permisos, ADMIN lista y crea", async () => {
    const sinPermisos = await crearUsuario("LIMITADO");
    const admin = await crearUsuario("ADMIN");
    expect((await listar(peticion("/api/categories"))).status).toBe(401);
    expect((await listar(peticion("/api/categories", { cookie: await cookieDe(sinPermisos) }))).status).toBe(403);
    const body = { nombre: "Regalos" };
    expect((await crear(peticion("/api/categories", { method: "POST", cookie: await cookieDe(sinPermisos), body }))).status).toBe(403);
    expect((await listar(peticion("/api/categories", { cookie: await cookieDe(admin) }))).status).toBe(200);
    expect((await crear(peticion("/api/categories", { method: "POST", cookie: await cookieDe(admin), body }))).status).toBe(201);
  });

  it("lista las categorías base ordenadas con su cantidad de productos", async () => {
    const inv = await crearUsuario("ADMIN");
    const cat = await db.category.findFirstOrThrow({ where: { nombre: "Cuadernos" } });
    await db.product.create({ data: { nombre: "Cuaderno 100h", categoryId: cat.id } });
    const res = await listar(peticion("/api/categories", { cookie: await cookieDe(inv) }));
    const { categories } = await res.json();
    expect(categories).toHaveLength(10);
    expect(categories.find((c: { nombre: string }) => c.nombre === "Cuadernos").productos).toBe(1);
  });

  it("rechaza un nombre repetido sin importar mayúsculas ni espacios (409) y uno vacío (400)", async () => {
    const inv = await crearUsuario("ADMIN");
    const cookie = await cookieDe(inv);
    const dup = await crear(peticion("/api/categories", { method: "POST", cookie, body: { nombre: "  cuadernos " } }));
    expect(dup.status).toBe(409);
    const vacio = await crear(peticion("/api/categories", { method: "POST", cookie, body: { nombre: "   " } }));
    expect(vacio.status).toBe(400);
  });

  it("renombra sin tocar los productos y no deja chocar con otra categoría", async () => {
    const inv = await crearUsuario("ADMIN");
    const cookie = await cookieDe(inv);
    const cat = await db.category.findFirstOrThrow({ where: { nombre: "Cuadernos" } });
    const p = await db.product.create({ data: { nombre: "Cuaderno 100h", categoryId: cat.id } });

    const ok = await actualizar(
      peticion(`/api/categories/${cat.id}`, { method: "PATCH", cookie, body: { nombre: "Cuadernos y libretas" } }),
      ctx(cat.id),
    );
    expect(ok.status).toBe(200);
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).categoryId).toBe(cat.id);

    const choque = await actualizar(
      peticion(`/api/categories/${cat.id}`, { method: "PATCH", cookie, body: { nombre: "oficina" } }),
      ctx(cat.id),
    );
    expect(choque.status).toBe(409);
  });

  it("desactivar una categoría conserva sus productos; 404 si no existe", async () => {
    const inv = await crearUsuario("ADMIN");
    const cookie = await cookieDe(inv);
    const cat = await db.category.findFirstOrThrow({ where: { nombre: "Oficina" } });
    const p = await db.product.create({ data: { nombre: "Grapadora", categoryId: cat.id } });
    const off = await actualizar(
      peticion(`/api/categories/${cat.id}`, { method: "PATCH", cookie, body: { activo: false } }),
      ctx(cat.id),
    );
    expect((await off.json()).category.activo).toBe(false);
    expect(await db.product.findUnique({ where: { id: p.id } })).not.toBeNull();
    const no = await actualizar(
      peticion("/api/categories/99999", { method: "PATCH", cookie, body: { activo: false } }),
      ctx(99999),
    );
    expect(no.status).toBe(404);
  });
});
