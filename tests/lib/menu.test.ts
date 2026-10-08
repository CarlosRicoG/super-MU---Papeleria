import { describe, expect, it } from "vitest";
import { itemParaRuta, menuPara, rutaInicio } from "@/lib/menu";

const ids = (rol: string) => menuPara(rol).map((s) => s.id);

describe("menú por rol", () => {
  it("ADMIN ve las 7 secciones", () => {
    expect(ids("ADMIN")).toEqual(["dashboard", "ventas", "inventario", "compras", "caja", "reportes", "admin"]);
  });
  it("VENDEDOR ve ventas, productos y caja, nada de administración", () => {
    expect(ids("VENDEDOR")).toEqual(["ventas", "inventario", "caja"]);
    const inv = menuPara("VENDEDOR").find((s) => s.id === "inventario")!;
    expect(inv.items.map((i) => i.label)).toEqual(["Productos"]);
  });
  it("INVENTARIO ve inventario y compras", () => {
    expect(ids("INVENTARIO")).toEqual(["inventario", "compras"]);
  });
  it("cada rol tiene ruta de inicio", () => {
    expect(rutaInicio("ADMIN")).toBe("/dashboard");
    expect(rutaInicio("VENDEDOR")).toBe("/ventas/nueva");
    expect(rutaInicio("INVENTARIO")).toBe("/inventario/productos");
  });
  it("itemParaRuta elige la coincidencia más específica", () => {
    expect(itemParaRuta("/ventas/nueva")?.href).toBe("/ventas/nueva");
    expect(itemParaRuta("/ventas/12")?.href).toBe("/ventas");
    expect(itemParaRuta("/nada")).toBeUndefined();
  });
});
