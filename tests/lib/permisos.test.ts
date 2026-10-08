import { describe, expect, it } from "vitest";
import { PERMISOS, ROLES, permisosDe, tienePermiso } from "@/lib/permisos";

describe("permisos por rol", () => {
  it("el único rol es ADMIN y tiene todos los permisos", () => {
    expect([...ROLES]).toEqual(["ADMIN"]);
    for (const p of PERMISOS) expect(tienePermiso("ADMIN", p)).toBe(true);
  });
  it("un rol desconocido no tiene nada", () => {
    expect(tienePermiso("VENDEDOR", "ventas.crear")).toBe(false);
    expect(tienePermiso("HACKER", "productos.ver")).toBe(false);
    expect(permisosDe("HACKER")).toEqual([]);
  });
});
