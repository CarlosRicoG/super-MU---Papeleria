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
    for (const ruta of ["/ventas/clientes", "/ventas/cotizaciones", "/inventario/promociones", "/inventario/kits", "/caja/conciliacion", "/etiquetas", "/caja/cierres", "/inventario/conteo", "/ventas/cobranza", "/inventario/margenes", "/admin/seguridad"]) {
      const res = await page.goto(ruta);
      expect(res?.status(), ruta).toBeLessThan(400);
      await expect(page.locator("h1").first(), ruta).toBeVisible();
    }
    expect(errores).toEqual([]);
  });
});

test.describe("app instalable (PWA)", () => {
  test("registra el service worker y, sin red, muestra la pantalla sin conexión", async ({ page, context }) => {
    await entrar(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Esperar a que el service worker controle la página
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const manifiesto = await (await page.request.get("/manifest.webmanifest")).json();
    expect(manifiesto.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBe(true);

    await context.setOffline(true);
    await page.goto("/ventas").catch(() => {});
    await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
    await context.setOffline(false);
    // La API nunca queda guardada en el equipo
    const claves = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat());
    expect(claves.some((p) => p.startsWith("/api/"))).toBe(false);
  });
});

test.describe("rol cajero", () => {
  test("el administrador crea un cajero que vende pero no entra a lo administrativo", async ({ page, browser }) => {
    await entrar(page);
    const roles = await (await page.request.get("/admin/usuarios")).text();
    // Los roles viajan en la propia pantalla de usuarios (JSON escapado dentro del HTML)
    const idCajero = Number(/\\"id\\":(\d+),\\"nombre\\":\\"CAJERO\\"/.exec(roles)?.[1]);
    expect(idCajero).toBeGreaterThan(0);
    const correo = `cajero${Date.now()}@e2e.test`;
    const creado = await page.request.post("/api/users", { data: { nombre: "Cajero E2E", email: correo, password: "CajeroE2E-2026", roleId: idCajero } });
    expect(creado.status()).toBe(201);

    const ctx = await browser.newContext();
    const p2 = await ctx.newPage();
    await p2.goto("/login");
    await p2.getByLabel("Correo").fill(correo);
    await p2.locator("#password").fill("CajeroE2E-2026");
    await p2.getByRole("button", { name: /entrar|ingresar|iniciar/i }).click();
    await expect(p2).toHaveURL(/\/ventas\/nueva/);
    await p2.goto("/admin/usuarios");
    await expect(p2).not.toHaveURL(/admin\/usuarios/);
    await p2.goto("/reportes");
    await expect(p2).not.toHaveURL(/\/reportes/);
    expect((await p2.request.get("/api/reports/ventas")).status()).toBe(403);
    await ctx.close();
  });
});
