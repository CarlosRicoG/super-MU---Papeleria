import { describe, expect, it } from "vitest";
import { PATRONES_CODE128, anchosCode128, esCode128B, svgCode128 } from "@/lib/code128";

describe("Code 128", () => {
  it("la tabla tiene 106 patrones únicos, de 6 anchos que suman 11 módulos", () => {
    expect(PATRONES_CODE128).toHaveLength(106);
    expect(new Set(PATRONES_CODE128).size).toBe(106);
    for (const p of PATRONES_CODE128) expect([...p].reduce((s, d) => s + Number(d), 0), p).toBe(11);
  });

  it("codifica con inicio B, dato, control y parada (PJJ123C)", () => {
    const a = anchosCode128("PJJ123C");
    // 1 inicio + 7 datos + 1 control = 9 símbolos de 11 módulos, más la parada de 13
    expect(a.reduce((s, x) => s + x, 0)).toBe(9 * 11 + 13);
    expect(a.slice(0, 6).join("")).toBe("211214"); // inicio B
    // control = (104 + 48·1 + 42·2 + 42·3 + 17·4 + 18·5 + 19·6 + 35·7) mod 103 = 879 mod 103 = 55
    expect(a.slice(8 * 6, 9 * 6).join("")).toBe(PATRONES_CODE128[55]);
    expect(PATRONES_CODE128[55]).toBe("311321");
    expect(a.slice(-7).join("")).toBe("2331112");
  });

  it("valida el texto y genera un SVG con barras", () => {
    expect(esCode128B("7701234567890")).toBe(true);
    expect(esCode128B("")).toBe(false);
    expect(esCode128B("ñandú")).toBe(false);
    expect(() => anchosCode128("ñ")).toThrow();
    const svg = svgCode128("CUA-001");
    expect(svg.startsWith("<svg")).toBe(true);
    expect((svg.match(/<rect/g) ?? []).length).toBeGreaterThan(20);
  });
});
