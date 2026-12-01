import { describe, expect, it } from "vitest";
import { GUIAS, guiaPorSlug } from "@/lib/guias";

describe("guías públicas de papelería", () => {
  it("tienen slugs únicos y válidos para una URL", () => {
    const slugs = GUIAS.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("cada guía trae título, descripción de buen largo para buscadores, secciones y preguntas", () => {
    for (const g of GUIAS) {
      expect(g.titulo.length).toBeGreaterThan(20);
      expect(g.descripcion.length).toBeGreaterThanOrEqual(80);
      expect(g.descripcion.length).toBeLessThanOrEqual(200);
      expect(g.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.secciones.length).toBeGreaterThanOrEqual(3);
      expect(g.preguntas.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("encuentra una guía por su slug y devuelve undefined si no existe", () => {
    expect(guiaPorSlug(GUIAS[0].slug)).toBe(GUIAS[0]);
    expect(guiaPorSlug("no-existe")).toBeUndefined();
  });
});
