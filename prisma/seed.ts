import { PrismaClient } from "@prisma/client";
import { sembrarAdmin, sembrarBase } from "./seed-base";

const db = new PrismaClient();

async function main() {
  await sembrarBase(db);
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@supermu.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin12345";
  const creado = await sembrarAdmin(db, { nombre: "Administrador", email, password });
  console.log(creado ? `Administrador creado: ${email} (cambia la contraseña)` : "El administrador ya existía");
}

main().finally(() => db.$disconnect());
