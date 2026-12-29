import { test } from "@playwright/test";
import { asegurarCajaAbierta, entrar, productoConStock, agregarAlCarrito } from "./ayudas";

// No son pruebas con aserciones: sacan capturas para revisar a ojo cómo se ve la app (claro, oscuro y celular).
const RUTAS = ["/dashboard", "/ventas/nueva", "/ventas", "/ventas/clientes", "/ventas/cotizaciones", "/inventario/productos", "/inventario/promociones", "/inventario/kits", "/caja", "/caja/conciliacion", "/reportes", "/guias"];

for (const modo of ["claro", "oscuro"] as const) {
  test(`capturas en modo ${modo}`, async ({ page }) => {
    await page.addInitScript((m) => localStorage.setItem("mu_tema", m), modo);
    await page.goto("/login");
    await page.screenshot({ path: `e2e-resultados/capturas/${modo}-login.png` });
    await entrar(page);
    await asegurarCajaAbierta(page);
    const p = await productoConStock(page);
    await agregarAlCarrito(page, p.nombre);
    for (const ruta of RUTAS) {
      await page.goto(ruta);
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `e2e-resultados/capturas/${modo}${ruta.replace(/\//g, "_")}.png`, fullPage: false });
    }
  });
}

test("capturas en celular", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await entrar(page);
  for (const ruta of ["/dashboard", "/ventas/nueva", "/ventas/clientes"]) {
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `e2e-resultados/capturas/celular${ruta.replace(/\//g, "_")}.png` });
  }
  await ctx.close();
});
