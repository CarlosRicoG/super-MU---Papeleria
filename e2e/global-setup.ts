import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { ENTORNO_E2E } from "../playwright.config";

// Base desechable: se recrea en cada corrida con el administrador y un poco de datos de demostración.
export default function setup() {
  if (process.env.E2E_REUSAR_BD) return; // depuración: reutiliza la base y el servidor que ya están corriendo
  for (const sufijo of ["", "-journal"]) rmSync(`prisma/e2e.db${sufijo}`, { force: true });
  const env = { ...process.env, ...ENTORNO_E2E };
  const correr = (cmd: string) => execSync(cmd, { stdio: "inherit", env });
  correr("npx prisma db push --skip-generate");
  correr("npx tsx prisma/seed.ts");
  correr("npx tsx prisma/seed-demo.ts --productos 120 --dias 20 --ventas-dia 8 --proveedores 5");
}
