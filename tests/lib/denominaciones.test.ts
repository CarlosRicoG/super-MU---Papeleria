import { describe, expect, it } from "vitest";
import { DENOMINACIONES, totalConteo } from "@/lib/denominaciones";

describe("conteo de efectivo por denominación", () => {
  it("suma billetes y monedas", () => {
    expect(totalConteo({ 50000: 3, 20000: 1, 1000: 12, 500: 2 })).toBe(150000 + 20000 + 12000 + 1000);
  });

  it("un conteo vacío da cero", () => {
    expect(totalConteo({})).toBe(0);
  });

  it("ignora cantidades negativas, decimales inválidos y valores que no son número", () => {
    expect(totalConteo({ 10000: -2, 5000: Number.NaN, 2000: 1.9 })).toBe(2000);
  });

  it("las denominaciones vienen de mayor a menor y sin repetirse", () => {
    const valores = DENOMINACIONES.map((d) => d.valor);
    expect(valores).toEqual([...valores].sort((a, b) => b - a));
    expect(new Set(valores).size).toBe(valores.length);
  });
});
