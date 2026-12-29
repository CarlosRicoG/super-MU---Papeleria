import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sw = readFileSync("public/sw.js", "utf8");

describe("service worker", () => {
  it("nunca guarda la API ni las páginas internas", () => {
    expect(sw).toMatch(/startsWith\("\/api\/"\)\) return/);
    // solo escribe en caché el contenido estático y la precarga
    expect(sw.match(/cache\.put\(/g)).toHaveLength(1);
    expect(sw.match(/estatico\.add\(/g)).toHaveLength(1);
    expect(sw).toMatch(/esEstatico\(url\)/);
  });
  it("precarga la pantalla sin conexión y los íconos", () => {
    expect(sw).toContain('"/offline"');
    expect(sw).toContain("/icons/icon-192.png");
  });
});
