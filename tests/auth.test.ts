import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { POST as cambiarClave } from "@/app/api/auth/password/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const credenciales = (email: string, password: string) =>
  peticion("/api/auth/login", { method: "POST", body: { email, password } });

describe("login", () => {
  beforeEach(resetDb);

  it("inicia sesión y entrega cookie httpOnly", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const res = await login(credenciales("admin@test.com", "Clave1234"));
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("mu_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    const body = await res.json();
    expect(body.user).toMatchObject({ email: "admin@test.com", rol: "ADMIN" });
    expect(JSON.stringify(body)).not.toContain("passwordHash");
  });

  it("normaliza el correo (mayúsculas y espacios)", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const res = await login(credenciales("  ADMIN@Test.com ", "Clave1234"));
    expect(res.status).toBe(200);
  });

  it("da el mismo error para contraseña mala y correo inexistente", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const malaClave = await login(credenciales("admin@test.com", "incorrecta"));
    const noExiste = await login(credenciales("nadie@test.com", "Clave1234"));
    expect(malaClave.status).toBe(401);
    expect(noExiste.status).toBe(401);
    expect((await malaClave.json()).error).toBe((await noExiste.json()).error);
  });

  it("bloquea tras 5 intentos fallidos, incluso con la clave correcta", async () => {
    await crearUsuario("ADMIN", "v@test.com", "Clave1234");
    for (let i = 0; i < 5; i++) await login(credenciales("v@test.com", "mala"));
    const res = await login(credenciales("v@test.com", "Clave1234"));
    expect(res.status).toBe(423);
  });

  it("un login correcto reinicia el contador de fallos", async () => {
    await crearUsuario("ADMIN", "v@test.com", "Clave1234");
    for (let i = 0; i < 3; i++) await login(credenciales("v@test.com", "mala"));
    expect((await login(credenciales("v@test.com", "Clave1234"))).status).toBe(200);
    const u = await db.user.findUniqueOrThrow({ where: { email: "v@test.com" } });
    expect(u.intentosFallidos).toBe(0);
  });

  it("el bloqueo resiste intentos fallidos simultáneos", async () => {
    await crearUsuario("ADMIN", "v@test.com", "Clave1234");
    await Promise.all(Array.from({ length: 10 }, () => login(credenciales("v@test.com", "mala"))));
    const res = await login(credenciales("v@test.com", "Clave1234"));
    expect(res.status).toBe(423);
  });

  it("la cookie es Secure solo cuando COOKIE_SECURE=true", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const sin = await login(credenciales("admin@test.com", "Clave1234"));
    expect((sin.headers.get("set-cookie") ?? "").toLowerCase()).not.toContain("secure");
    process.env.COOKIE_SECURE = "true";
    try {
      const con = await login(credenciales("admin@test.com", "Clave1234"));
      expect((con.headers.get("set-cookie") ?? "").toLowerCase()).toContain("secure");
    } finally {
      delete process.env.COOKIE_SECURE;
    }
  });

  it("no deja entrar a un usuario desactivado", async () => {
    const u = await crearUsuario("ADMIN", "v@test.com", "Clave1234");
    await db.user.update({ where: { id: u.id }, data: { activo: false } });
    expect((await login(credenciales("v@test.com", "Clave1234"))).status).toBe(403);
  });

  it("valida el cuerpo con Zod (400, no 500)", async () => {
    const res = await login(peticion("/api/auth/login", { method: "POST", body: { email: "no-es-correo" } }));
    expect(res.status).toBe(400);
  });

  it("registra el login en la auditoría", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    await login(credenciales("admin@test.com", "Clave1234"));
    expect(await db.auditLog.count({ where: { accion: "LOGIN" } })).toBe(1);
  });
});

describe("/api/auth/me y logout", () => {
  beforeEach(resetDb);

  it("devuelve el usuario y sus permisos con sesión válida", async () => {
    const u = await crearUsuario("ADMIN");
    const res = await me(peticion("/api/auth/me", { cookie: await cookieDe(u) }));
    expect(res.status).toBe(200);
    const { user } = await res.json();
    expect(user.rol).toBe("ADMIN");
    expect(user.permisos).toContain("ventas.crear");
    expect(user.permisos).toContain("admin.usuarios");
  });

  it("un rol sin permisos recibe lista de permisos vacía", async () => {
    const u = await crearUsuario("LIMITADO");
    const { user } = await (await me(peticion("/api/auth/me", { cookie: await cookieDe(u) }))).json();
    expect(user.permisos).toEqual([]);
  });

  it("401 sin cookie y con cookie manipulada", async () => {
    expect((await me(peticion("/api/auth/me"))).status).toBe(401);
    expect((await me(peticion("/api/auth/me", { cookie: "mu_session=basura" }))).status).toBe(401);
  });

  it("401 si el usuario fue desactivado aunque su cookie siga vigente", async () => {
    const u = await crearUsuario("ADMIN");
    const cookie = await cookieDe(u);
    await db.user.update({ where: { id: u.id }, data: { activo: false } });
    expect((await me(peticion("/api/auth/me", { cookie }))).status).toBe(401);
  });

  it("logout limpia la cookie", async () => {
    const res = await logout(peticion("/api/auth/logout", { method: "POST" }));
    expect(res.status).toBe(200);
    const cookie = (res.headers.get("set-cookie") ?? "").toLowerCase();
    expect(cookie).toContain("mu_session=;");
    expect(cookie).toContain("max-age=0");
  });
});

describe("cambiar contraseña propia", () => {
  beforeEach(resetDb);

  it("exige la actual, guarda la nueva y deja rastro en auditoría", async () => {
    const u = await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const cookie = await cookieDe(u);
    const cambiar = (body: object) => cambiarClave(peticion("/api/auth/password", { method: "POST", cookie, body }));

    expect((await cambiar({ actual: "incorrecta1", nueva: "NuevaClave99" })).status).toBe(400);
    expect((await cambiar({ actual: "Clave1234", nueva: "Clave1234" })).status).toBe(400);
    expect((await cambiar({ actual: "Clave1234", nueva: "corta" })).status).toBe(400);
    expect((await cambiar({ actual: "Clave1234", nueva: "NuevaClave99" })).status).toBe(200);

    expect((await login(credenciales("admin@test.com", "Clave1234"))).status).toBe(401);
    expect((await login(credenciales("admin@test.com", "NuevaClave99"))).status).toBe(200);
    expect(await db.auditLog.count({ where: { accion: "PASSWORD_CAMBIADA", userId: u.id } })).toBe(1);
  });

  it("exige que la nueva mezcle letras y números", async () => {
    const u = await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const cookie = await cookieDe(u);
    const cambiar = (nueva: string) => cambiarClave(peticion("/api/auth/password", { method: "POST", cookie, body: { actual: "Clave1234", nueva } }));
    expect((await cambiar("sololetrasaqui")).status).toBe(400);
    expect((await cambiar("1234567890")).status).toBe(400);
    expect((await cambiar("Mezcla12345")).status).toBe(200);
  });

  it("cierra las otras sesiones abiertas pero conserva la actual", async () => {
    const u = await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const vieja = await cookieDe(u);
    const otra = await cookieDe(u);
    await new Promise((r) => setTimeout(r, 1100)); // el token se fecha en segundos
    const res = await cambiarClave(peticion("/api/auth/password", { method: "POST", cookie: vieja, body: { actual: "Clave1234", nueva: "NuevaClave99" } }));
    expect(res.status).toBe(200);
    const nueva = (res.headers.get("set-cookie") ?? "").split(";")[0];
    expect((await me(peticion("/api/auth/me", { cookie: otra }))).status).toBe(401);
    expect((await me(peticion("/api/auth/me", { cookie: vieja }))).status).toBe(401);
    expect((await me(peticion("/api/auth/me", { cookie: nueva }))).status).toBe(200);
  });

  it("sin sesión responde 401", async () => {
    const res = await cambiarClave(peticion("/api/auth/password", { method: "POST", body: { actual: "x", nueva: "NuevaClave99" } }));
    expect(res.status).toBe(401);
  });
});
