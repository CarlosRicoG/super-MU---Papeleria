import { describe, expect, it } from "vitest";
import { firmarToken, verificarToken } from "@/lib/token";

describe("token de sesión", () => {
  it("firma y verifica", async () => {
    const t = await firmarToken({ uid: 7, rol: "ADMIN", nombre: "Ana" });
    expect(await verificarToken(t)).toEqual({ uid: 7, rol: "ADMIN", nombre: "Ana" });
  });
  it("rechaza ausente, basura y manipulado", async () => {
    expect(await verificarToken(undefined)).toBeNull();
    expect(await verificarToken("basura")).toBeNull();
    const t = await firmarToken({ uid: 1, rol: "VENDEDOR", nombre: "X" });
    const manipulado = t.slice(0, -3) + (t.endsWith("aaa") ? "bbb" : "aaa");
    expect(await verificarToken(manipulado)).toBeNull();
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
