import { expect, type Page } from "@playwright/test";

export const ADMIN = { email: "admin@e2e.test", password: "ClaveE2E123" };

export async function entrar(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(ADMIN.email);
  await page.locator("#password").fill(ADMIN.password);
  await page.getByRole("button", { name: /entrar|ingresar|iniciar/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Abre la caja si el punto de venta la pide cerrada. */
export async function asegurarCajaAbierta(page: Page) {
  await page.goto("/ventas/nueva");
  const abrir = page.getByRole("button", { name: /abrir caja y empezar/i });
  if (await abrir.isVisible({ timeout: 4000 }).catch(() => false)) {
    await page.locator("#pv-monto").fill("50000");
    await abrir.click();
  }
  await expect(page.getByLabel("Buscar producto o escanear código")).toBeVisible();
}

/** Nombre de un producto vendible con stock, para buscarlo en el punto de venta. */
export async function productoConStock(page: Page) {
  const res = await page.request.get("/api/products?tipo=VENTA&stock=DISPONIBLE&pageSize=1");
  const { items } = await res.json();
  return items[0] as { id: number; nombre: string; precioVenta: number };
}

export async function agregarAlCarrito(page: Page, nombre: string) {
  const buscador = page.getByLabel("Buscar producto o escanear código");
  await buscador.fill(nombre);
  await page.getByRole("button", { name: new RegExp(nombre.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }).first().click();
}
