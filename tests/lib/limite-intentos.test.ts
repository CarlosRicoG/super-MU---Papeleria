import { describe, expect, it } from "vitest";
import { excedido, limpiarFallos, registrarFallo } from "@/lib/limite-intentos";

describe("límite de intentos por origen", () => {
  it("bloquea al llegar a 20 fallos y se libera pasada la ventana o al acertar", () => {
    const o = "1.2.3.4";
    const t0 = 1_000_000;
    for (let i = 0; i < 19; i++) registrarFallo(o, t0);
    expect(excedido(o, t0)).toBe(false);
    registrarFallo(o, t0);
    expect(excedido(o, t0)).toBe(true);
    expect(excedido(o, t0 + 16 * 60_000)).toBe(false);

    for (let i = 0; i < 20; i++) registrarFallo(o, t0);
    limpiarFallos(o);
    expect(excedido(o, t0)).toBe(false);
  });

  it("cada origen cuenta por separado", () => {
    for (let i = 0; i < 20; i++) registrarFallo("9.9.9.9", 5);
    expect(excedido("9.9.9.9", 5)).toBe(true);
    expect(excedido("8.8.8.8", 5)).toBe(false);
  });
});
