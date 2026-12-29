import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("manifiesto de la app instalable", () => {
  it("se instala como app independiente con atajos a las pantallas del día a día", () => {
    const m = manifest();
    expect(m.display).toBe("standalone");
    expect(m.shortcuts?.map((s) => s.url)).toEqual(["/ventas/nueva", "/caja", "/ventas/clientes"]);
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
    // Para poder instalarla hacen falta íconos PNG de 192 y 512 px
    expect(m.icons?.some((i) => i.sizes === "192x192" && i.type === "image/png")).toBe(true);
    expect(m.icons?.some((i) => i.sizes === "512x512" && i.type === "image/png")).toBe(true);
  });
});
