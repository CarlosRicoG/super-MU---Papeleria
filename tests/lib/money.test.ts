import { describe, expect, it } from "vitest";
import { formatCOP, formatCorto, parseCOP } from "@/lib/money";

describe("formato corto para gráficas", () => {
  it("abrevia miles, millones y miles de millones", () => {
    expect(formatCorto(800)).toBe("$800");
    expect(formatCorto(45_000)).toBe("$45 mil");
    expect(formatCorto(1_500_000)).toBe("$1,5 M");
    expect(formatCorto(98_765_432)).toBe("$98,8 M");
    expect(formatCorto(2_300_000_000)).toBe("$2,3 mil M");
    expect(formatCorto(-2_500_000)).toBe("-$2,5 M");
    expect(formatCorto(0)).toBe("$0");
  });
});

describe("dinero COP", () => {
  it("formatea con separador de miles y sin decimales", () => {
    expect(formatCOP(15000)).toMatch(/\$\s?15\.000/);
    expect(formatCOP(0)).toMatch(/\$\s?0/);
  });
  it("formatea negativos", () => {
    expect(formatCOP(-2500)).toMatch(/2\.500/);
  });
  it("parsea texto a entero", () => {
    expect(parseCOP("$ 15.000")).toBe(15000);
    expect(parseCOP("abc")).toBe(0);
    expect(parseCOP("")).toBe(0);
  });
});
