import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/hash";
import { GET as listar, POST as crear } from "@/app/api/users/route";
import { PATCH as actualizar } from "@/app/api/users/[id]/route";
import { GET as roles } from "@/app/api/roles/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function rolId(nombre: string) {
  return (await db.role.findUniqueOrThrow({ where: { nombre } })).id;
}

describe("permisos de /api/users y /api/roles", () => {
  beforeEach(resetDb);

  it("401 sin sesión, 403 para VENDEDOR e INVENTARIO, 200 para ADMIN", async () => {
    const admin = await crearUsuario("ADMIN");
    const vend = await crearUsuario("VENDEDOR");
    const inv = await crearUsuario("INVENTARIO");
    expect((await listar(peticion("/api/users"))).status).toBe(401);
    expect((await listar(peticion("/api/users", { cookie: await cookieDe(vend) }))).status).toBe(403);
    expect((await listar(peticion("/api/users", { cookie: await cookieDe(inv) }))).status).toBe(403);
    expect((await roles(peticion("/api/roles", { cookie: await cookieDe(vend) }))).status).toBe(403);
    const res = await listar(peticion("/api/users", { cookie: await cookieDe(admin) }));
    expect(res.status).toBe(200);
    const { users } = await res.json();
    expect(users).toHaveLength(3);
    expect(JSON.stringify(users)).not.toContain("passwordHash");
  });

  it("lista los 3 roles", async () => {
    const admin = await crearUsuario("ADMIN");
    const res = await roles(peticion("/api/roles", { cookie: await cookieDe(admin) }));
    const { roles: lista } = await res.json();
    expect(lista.map((r: { nombre: string }) => r.nombre)).toEqual(["ADMIN", "VENDEDOR", "INVENTARIO"]);
  });
});

describe("crear usuario", () => {
  beforeEach(resetDb);

  it("crea con hash, correo normalizado y auditoría", async () => {
    const admin = await crearUsuario("ADMIN");
    const res = await crear(
      peticion("/api/users", {
        method: "POST",
        cookie: await cookieDe(admin),
        body: { nombre: "Laura", email: " Laura@SuperMU.com ", password: "Segura1234", roleId: await rolId("VENDEDOR") },
      }),
    );
    expect(res.status).toBe(201);
    const { user } = await res.json();
    expect(user).toMatchObject({ nombre: "Laura", email: "laura@supermu.com", activo: true });
    expect(user.role.nombre).toBe("VENDEDOR");
    const guardado = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(guardado.passwordHash).not.toBe("Segura1234");
    expect(await verifyPassword("Segura1234", guardado.passwordHash)).toBe(true);
    expect(await db.auditLog.count({ where: { accion: "USUARIO_CREADO", entidadId: user.id } })).toBe(1);
  });

  it("rechaza contraseña corta, correo repetido (sin importar mayúsculas) y rol inexistente", async () => {
    const admin = await crearUsuario("ADMIN", "admin@test.com");
    const cookie = await cookieDe(admin);
    const roleId = await rolId("VENDEDOR");
    const base = { nombre: "Laura", email: "laura@test.com", password: "Segura1234", roleId };

    const corta = await crear(peticion("/api/users", { method: "POST", cookie, body: { ...base, password: "123" } }));
    expect(corta.status).toBe(400);
    expect((await corta.json()).error).toMatch(/8 caracteres/);

    const repetido = await crear(peticion("/api/users", { method: "POST", cookie, body: { ...base, email: "ADMIN@test.com" } }));
    expect(repetido.status).toBe(409);

    const rolMalo = await crear(peticion("/api/users", { method: "POST", cookie, body: { ...base, roleId: 9999 } }));
    expect(rolMalo.status).toBe(400);
  });
});

describe("actualizar usuario", () => {
  beforeEach(resetDb);

  it("cambia nombre, rol y estado, y resetea contraseña con hash", async () => {
    const admin = await crearUsuario("ADMIN");
    const vend = await crearUsuario("VENDEDOR");
    const cookie = await cookieDe(admin);
    const res = await actualizar(
      peticion(`/api/users/${vend.id}`, {
        method: "PATCH",
        cookie,
        body: { nombre: "Nuevo Nombre", roleId: await rolId("INVENTARIO"), password: "OtraClave99" },
      }),
      ctx(vend.id),
    );
    expect(res.status).toBe(200);
    const { user } = await res.json();
    expect(user.nombre).toBe("Nuevo Nombre");
    expect(user.role.nombre).toBe("INVENTARIO");
    const db1 = await db.user.findUniqueOrThrow({ where: { id: vend.id } });
    expect(await verifyPassword("OtraClave99", db1.passwordHash)).toBe(true);

    const off = await actualizar(
      peticion(`/api/users/${vend.id}`, { method: "PATCH", cookie, body: { activo: false } }),
      ctx(vend.id),
    );
    expect((await off.json()).user.activo).toBe(false);
    expect(await db.auditLog.count({ where: { entidad: "User", entidadId: vend.id } })).toBeGreaterThanOrEqual(2);
  });

  it("no deja desactivar ni bajar de rol al último administrador activo", async () => {
    const admin = await crearUsuario("ADMIN");
    const cookie = await cookieDe(admin);
    const desactivar = await actualizar(
      peticion(`/api/users/${admin.id}`, { method: "PATCH", cookie, body: { activo: false } }),
      ctx(admin.id),
    );
    expect(desactivar.status).toBe(409);
    const bajar = await actualizar(
      peticion(`/api/users/${admin.id}`, { method: "PATCH", cookie, body: { roleId: await rolId("VENDEDOR") } }),
      ctx(admin.id),
    );
    expect(bajar.status).toBe(409);
    expect((await db.user.findUniqueOrThrow({ where: { id: admin.id } })).activo).toBe(true);
  });

  it("permite desactivar un administrador si queda otro activo", async () => {
    const admin1 = await crearUsuario("ADMIN", "a1@test.com");
    const admin2 = await crearUsuario("ADMIN", "a2@test.com");
    const res = await actualizar(
      peticion(`/api/users/${admin2.id}`, { method: "PATCH", cookie: await cookieDe(admin1), body: { activo: false } }),
      ctx(admin2.id),
    );
    expect(res.status).toBe(200);
  });

  it("con dos administradores que se desactivan a la vez, siempre queda uno activo", async () => {
    const a1 = await crearUsuario("ADMIN", "a1@test.com");
    const a2 = await crearUsuario("ADMIN", "a2@test.com");
    const [c1, c2] = [await cookieDe(a1), await cookieDe(a2)];
    await Promise.all([
      actualizar(peticion(`/api/users/${a2.id}`, { method: "PATCH", cookie: c1, body: { activo: false } }), ctx(a2.id)),
      actualizar(peticion(`/api/users/${a1.id}`, { method: "PATCH", cookie: c2, body: { activo: false } }), ctx(a1.id)),
    ]);
    const activos = await db.user.count({ where: { activo: true, role: { nombre: "ADMIN" } } });
    expect(activos).toBeGreaterThanOrEqual(1);
  });

  it("reactivar un usuario desbloquea su cuenta", async () => {
    const admin = await crearUsuario("ADMIN");
    const vend = await crearUsuario("VENDEDOR");
    await db.user.update({
      where: { id: vend.id },
      data: { activo: false, intentosFallidos: 3, bloqueadoHasta: new Date(Date.now() + 600_000) },
    });
    await actualizar(
      peticion(`/api/users/${vend.id}`, { method: "PATCH", cookie: await cookieDe(admin), body: { activo: true } }),
      ctx(vend.id),
    );
    const u = await db.user.findUniqueOrThrow({ where: { id: vend.id } });
    expect(u.intentosFallidos).toBe(0);
    expect(u.bloqueadoHasta).toBeNull();
  });

  it("400 con id inválido o cuerpo vacío, 404 si no existe", async () => {
    const admin = await crearUsuario("ADMIN");
    const cookie = await cookieDe(admin);
    expect((await actualizar(peticion("/api/users/abc", { method: "PATCH", cookie, body: { activo: true } }), ctx("abc"))).status).toBe(400);
    expect((await actualizar(peticion(`/api/users/${admin.id}`, { method: "PATCH", cookie, body: {} }), ctx(admin.id))).status).toBe(400);
    expect((await actualizar(peticion("/api/users/99999", { method: "PATCH", cookie, body: { activo: true } }), ctx(99999))).status).toBe(404);
  });
});
