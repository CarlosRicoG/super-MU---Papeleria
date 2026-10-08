import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

// La BD de pruebas es un archivo desechable: se borra y se recrea en cada corrida.
export default function setup() {
  for (const sufijo of ["", "-journal"]) rmSync(`prisma/test.db${sufijo}`, { force: true });
  execSync("npx prisma db push --skip-generate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
  });
}
