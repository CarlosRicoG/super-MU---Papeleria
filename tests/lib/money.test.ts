import { describe, expect, it } from "vitest";
import { formatCOP, parseCOP } from "@/lib/money";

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
