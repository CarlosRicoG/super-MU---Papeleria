import { describe, expect, it } from "vitest";
import { firmarToken, verificarToken } from "@/lib/token";

describe("token de sesión", () => {
  it("firma y verifica", async () => {
    const t = await firmarToken({ uid: 7, rol: "ADMIN", nombre: "Ana" });
    expect(await verificarToken(t)).toMatchObject({ uid: 7, rol: "ADMIN", nombre: "Ana" });
    expect((await verificarToken(t))!.emitido).toBeGreaterThan(0);
  });
  it("rechaza ausente, basura y manipulado", async () => {
    expect(await verificarToken(undefined)).toBeNull();
    expect(await verificarToken("basura")).toBeNull();
    const t = await firmarToken({ uid: 1, rol: "VENDEDOR", nombre: "X" });
    const manipulado = t.slice(0, -3) + (t.endsWith("aaa") ? "bbb" : "aaa");
    expect(await verificarToken(manipulado)).toBeNull();
  });
  it("se niega a firmar con el SESSION_SECRET de ejemplo del repositorio", async () => {
    const original = process.env.SESSION_SECRET;
    process.env.SESSION_SECRET = "cambia-esto-por-un-texto-aleatorio-de-32-o-mas-caracteres";
    try {
      await expect(firmarToken({ uid: 1, rol: "ADMIN", nombre: "X" })).rejects.toThrow(/SESSION_SECRET/);
      expect(await verificarToken("a.b.c")).toBeNull();
    } finally {
      process.env.SESSION_SECRET = original;
    }
  });
  it("rechaza un token firmado con otro secreto", async () => {
    const t = await firmarToken({ uid: 1, rol: "ADMIN", nombre: "X" });
    const original = process.env.SESSION_SECRET;
    process.env.SESSION_SECRET = "otro-secreto-otro-secreto-otro-secreto-999";
    try {
      expect(await verificarToken(t)).toBeNull();
    } finally {
      process.env.SESSION_SECRET = original;
    }
  });
});
