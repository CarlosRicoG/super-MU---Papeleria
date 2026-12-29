import { expect, test } from "@playwright/test";
import { ADMIN, agregarAlCarrito, asegurarCajaAbierta, entrar, productoConStock } from "./ayudas";

test.describe("acceso", () => {
  test("rechaza una contraseña incorrecta y deja entrar con la correcta", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Correo").fill(ADMIN.email);
    await page.locator("#password").fill("ClaveEquivocada1");
    await page.getByRole("button", { name: /entrar/i }).click();
    await expect(page.getByText(/incorrectos/i)).toBeVisible();
    await entrar(page);
    await expect(page.locator("main")).toBeVisible();
  });

  test("sin sesión, una pantalla interna manda al login", async ({ page }) => {
    await page.goto("/ventas/clientes");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("venta de punta a punta", () => {
  test.beforeEach(async ({ page }) => entrar(page));

  test("abre caja, vende en efectivo y deja el ticket", async ({ page }) => {
    await asegurarCajaAbierta(page);
    const p = await productoConStock(page);
    await agregarAlCarrito(page, p.nombre);
    await page.getByRole("button", { name: /^Cobrar/ }).click();
    await expect(page.getByText(/Venta #\d+ registrada/)).toBeVisible();
    // El botón "Nueva venta" nace con el foco: Enter alcanza para seguir con el siguiente cliente.
    await expect(page.getByRole("button", { name: /Nueva venta/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Venta #\d+ registrada/)).toBeHidden();
  });

  test("fía a un cliente nuevo y luego le registra un abono", async ({ page }) => {
    const nombre = `Cliente E2E ${Date.now()}`;
    await asegurarCajaAbierta(page);
    const p = await productoConStock(page);
    await agregarAlCarrito(page, p.nombre);
    await page.getByRole("button", { name: "Fiado" }).click();
    // Sin cliente, no deja cobrar
    await expect(page.getByRole("button", { name: /^Cobrar/ })).toBeDisabled();
    await page.getByRole("button", { name: /\+ Nuevo|Nuevo/ }).first().click();
    await page.getByLabel("Nombre").fill(nombre);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText(nombre).first()).toBeVisible();
    await page.getByRole("button", { name: /^Cobrar/ }).click();
    await expect(page.getByText(/Venta #\d+ registrada/)).toBeVisible();

    await page.goto("/ventas/clientes");
    await page.getByPlaceholder(/Buscar por nombre/).fill(nombre);
    await page.getByRole("row", { name: new RegExp(nombre) }).click();
    await expect(page.getByText("Debe", { exact: true })).toBeVisible();
    await page.getByLabel("Valor del abono").fill(String(p.precioVenta));
    await page.getByLabel("Método del abono").selectOption("TRANSFERENCIA");
    await page.getByRole("button", { name: "Abonar" }).click();
    await expect(page.getByText(/saldada/i)).toBeVisible();
  });

  test("las pantallas nuevas cargan sin errores", async ({ page }) => {
    const errores: string[] = [];
    page.on("pageerror", (e) => errores.push(e.message));
    for (const ruta of ["/ventas/clientes", "/ventas/cotizaciones", "/inventario/promociones", "/inventario/kits", "/caja/conciliacion", "/etiquetas", "/caja/cierres", "/inventario/conteo", "/admin/seguridad"]) {
      const res = await page.goto(ruta);
      expect(res?.status(), ruta).toBeLessThan(400);
      await expect(page.locator("h1").first(), ruta).toBeVisible();
    }
    expect(errores).toEqual([]);
  });
});
