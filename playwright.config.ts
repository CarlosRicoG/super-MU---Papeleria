import { defineConfig, devices } from "@playwright/test";

// Pruebas de navegador de punta a punta. Usan su propia base (prisma/e2e.db) y un servidor de producción en el puerto 3100,
// así que no tocan los datos de desarrollo ni compiten con `npm run dev`.
const PUERTO = 3100;

export const ENTORNO_E2E = {
  DATABASE_URL: "file:./e2e.db",
  SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-12345",
  COOKIE_SECURE: "false",
  SEED_ADMIN_EMAIL: "admin@e2e.test",
  SEED_ADMIN_PASSWORD: "ClaveE2E123",
};

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  outputDir: "./e2e-resultados/trazas",
  use: { baseURL: `http://localhost:${PUERTO}`, locale: "es-CO", trace: "retain-on-failure" },
  projects: [{ name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 } } }],
  webServer: {
    command: `npm run build && npx next start -p ${PUERTO}`,
    url: `http://localhost:${PUERTO}/login`,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    env: ENTORNO_E2E,
  },
});
