import { describe, expect, it } from "vitest";
import { PERMISOS, permisosDe, tienePermiso } from "@/lib/permisos";

describe("permisos por rol", () => {
  it("ADMIN tiene todos", () => {
    for (const p of PERMISOS) expect(tienePermiso("ADMIN", p)).toBe(true);
  });
  it("VENDEDOR vende y opera caja, pero no anula ni administra", () => {
    expect(tienePermiso("VENDEDOR", "ventas.crear")).toBe(true);
    expect(tienePermiso("VENDEDOR", "caja.operar")).toBe(true);
    expect(tienePermiso("VENDEDOR", "productos.ver")).toBe(true);
    expect(tienePermiso("VENDEDOR", "ventas.anular")).toBe(false);
    expect(tienePermiso("VENDEDOR", "admin.usuarios")).toBe(false);
    expect(tienePermiso("VENDEDOR", "reportes.ver")).toBe(false);
  });
  it("INVENTARIO gestiona stock y compras, pero no vende ni ve reportes", () => {
    expect(tienePermiso("INVENTARIO", "productos.editar")).toBe(true);
    expect(tienePermiso("INVENTARIO", "compras.gestionar")).toBe(true);
    expect(tienePermiso("INVENTARIO", "ventas.crear")).toBe(false);
    expect(tienePermiso("INVENTARIO", "caja.operar")).toBe(false);
    expect(tienePermiso("INVENTARIO", "reportes.ver")).toBe(false);
  });
  it("un rol desconocido no tiene nada", () => {
    expect(tienePermiso("HACKER", "productos.ver")).toBe(false);
    expect(permisosDe("HACKER")).toEqual([]);
  });
});
