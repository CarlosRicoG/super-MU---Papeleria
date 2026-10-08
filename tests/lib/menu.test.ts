import { describe, expect, it } from "vitest";
import { itemParaRuta, menuPara, rutaInicio } from "@/lib/menu";

describe("menú", () => {
  it("ADMIN ve las 7 secciones", () => {
    expect(menuPara("ADMIN").map((s) => s.id)).toEqual([
      "dashboard", "ventas", "inventario", "compras", "caja", "reportes", "admin",
    ]);
  });
  it("un rol sin permisos no ve nada", () => {
    expect(menuPara("LIMITADO")).toEqual([]);
  });
  it("el administrador empieza en el dashboard", () => {
    expect(rutaInicio("ADMIN")).toBe("/dashboard");
  });
  it("itemParaRuta elige la coincidencia más específica", () => {
    expect(itemParaRuta("/ventas/nueva")?.href).toBe("/ventas/nueva");
    expect(itemParaRuta("/ventas/12")?.href).toBe("/ventas");
    expect(itemParaRuta("/nada")).toBeUndefined();
  });
});
