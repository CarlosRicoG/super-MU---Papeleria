import { describe, expect, it } from "vitest";
import { resolverPeriodo } from "@/lib/fechas";

const HOY = new Date(2026, 9, 28, 10, 0, 0);

describe("resolverPeriodo", () => {
  it("sin parámetros es el mes en curso, sin rango explícito", () => {
    expect(resolverPeriodo({}, HOY)).toEqual({ activo: "mes", rango: undefined });
  });
  it("acepta los atajos conocidos", () => {
    expect(resolverPeriodo({ p: "hoy" }, HOY)).toEqual({ activo: "hoy", rango: { desde: "2026-10-28", hasta: "2026-10-28" } });
    expect(resolverPeriodo({ p: "mes_anterior" }, HOY).rango).toEqual({ desde: "2026-09-01", hasta: "2026-09-30" });
  });
  it("acepta un rango propio válido", () => {
    expect(resolverPeriodo({ desde: "2026-10-01", hasta: "2026-10-05" }, HOY)).toEqual({ activo: "rango", rango: { desde: "2026-10-01", hasta: "2026-10-05" } });
  });
  it("ignora rangos mal formados o invertidos y atajos desconocidos", () => {
    expect(resolverPeriodo({ desde: "2026-10-09", hasta: "2026-10-01" }, HOY).activo).toBe("mes");
    expect(resolverPeriodo({ desde: "hola", hasta: "2026-10-01" }, HOY).activo).toBe("mes");
    expect(resolverPeriodo({ desde: "2026-02-31", hasta: "2026-03-01" }, HOY).activo).toBe("mes");
    expect(resolverPeriodo({ p: "inventado" }, HOY).activo).toBe("mes");
  });
});
