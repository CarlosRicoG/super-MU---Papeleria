import { describe, expect, it } from "vitest";
import { PERMISOS, ROLES, permisosDe, tienePermiso } from "@/lib/permisos";

describe("permisos por rol", () => {
  it("ADMIN tiene todos los permisos y CAJERO solo los del mostrador", () => {
    expect([...ROLES]).toEqual(["ADMIN", "CAJERO"]);
    expect(permisosDe("CAJERO").sort()).toEqual(["caja.operar", "clientes.gestionar", "productos.consultar", "ventas.crear", "ventas.ver_propias"]);
    for (const p of ["ventas.anular", "productos.ver", "productos.editar", "reportes.ver", "admin.usuarios", "compras.gestionar", "gastos.gestionar"] as const) expect(tienePermiso("CAJERO", p)).toBe(false);
    for (const p of PERMISOS) expect(tienePermiso("ADMIN", p)).toBe(true);
  });
  it("un rol desconocido no tiene nada", () => {
    expect(tienePermiso("VENDEDOR", "ventas.crear")).toBe(false);
    expect(tienePermiso("HACKER", "productos.ver")).toBe(false);
    expect(permisosDe("HACKER")).toEqual([]);
  });
});
