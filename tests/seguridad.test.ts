import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { verificarOrigen } from "@/lib/api";
import { passwordSegura } from "@/modules/auth/schema";
import { cambiarPassword, iniciarSesion } from "@/modules/auth/service";
import { crearUsuario, resetDb } from "./helpers";

const peticion = (method: string, headers: Record<string, string>) => new NextRequest("http://tienda.local/api/x", { method, headers });

describe("verificación de origen (CSRF)", () => {
  it("deja pasar lecturas, peticiones sin Origin y el mismo origen", () => {
    expect(() => verificarOrigen(peticion("GET", { origin: "https://malo.com", host: "tienda.local" }))).not.toThrow();
    expect(() => verificarOrigen(peticion("POST", { host: "tienda.local" }))).not.toThrow();
    expect(() => verificarOrigen(peticion("POST", { origin: "http://tienda.local", host: "tienda.local" }))).not.toThrow();
  });
  it("respeta el host reenviado por el proxy", () => {
    expect(() => verificarOrigen(peticion("POST", { origin: "https://mu.com", host: "127.0.0.1:3000", "x-forwarded-host": "mu.com" }))).not.toThrow();
  });
  it("rechaza escrituras desde otro sitio u origen ilegible", () => {
    expect(() => verificarOrigen(peticion("POST", { origin: "https://malo.com", host: "tienda.local" }))).toThrow(/Origen/);
    expect(() => verificarOrigen(peticion("DELETE", { origin: "null", host: "tienda.local" }))).toThrow(/Origen/);
  });
});

describe("contraseñas", () => {
  it("rechaza las más comunes y las repetitivas", () => {
    const s = passwordSegura("La contraseña");
    expect(s.safeParse("Password123").success).toBe(false);
    expect(s.safeParse("aaaaaaa1").success).toBe(false);
    expect(s.safeParse("Papel3ria-Sur").success).toBe(true);
  });
});

describe("auditoría de accesos", () => {
  beforeEach(resetDb);
  it("registra intentos fallidos y el bloqueo de la cuenta", async () => {
    const u = await crearUsuario("ADMIN", "a@test.com", "Clave1234");
    for (let i = 0; i < 5; i++) await expect(iniciarSesion("a@test.com", "mala")).rejects.toThrow();
    expect(await db.auditLog.count({ where: { userId: u.id, accion: "LOGIN_FALLIDO" } })).toBe(5);
    expect(await db.auditLog.count({ where: { userId: u.id, accion: "CUENTA_BLOQUEADA" } })).toBe(1);
  });
  it("limita las pruebas de contraseña actual al cambiarla", async () => {
    const u = await crearUsuario("ADMIN", "b@test.com", "Clave1234");
    for (let i = 0; i < 20; i++) await expect(cambiarPassword(u.id, "mala", "Nueva12345x")).rejects.toThrow(/actual/);
    await expect(cambiarPassword(u.id, "Clave1234", "Nueva12345x")).rejects.toThrow(/Demasiados/);
  });
});
