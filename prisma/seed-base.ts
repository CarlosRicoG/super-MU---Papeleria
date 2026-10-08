import type { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/hash";

export const ROLES_BASE = ["ADMIN", "VENDEDOR", "INVENTARIO"] as const;

export const CATEGORIAS_BASE = [
  "Cuadernos",
  "Lápices y esferos",
  "Papel y cartulina",
  "Colores y marcadores",
  "Útiles escolares",
  "Oficina",
  "Arte y manualidades",
  "Pegantes y cintas",
  "Impresión y copias",
  "Otros",
] as const;

export async function sembrarBase(db: PrismaClient) {
  for (const nombre of ROLES_BASE) {
    await db.role.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }
  for (const nombre of CATEGORIAS_BASE) {
    await db.category.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }
}

/** Crea el administrador inicial. Devuelve true si lo creó, false si ya existía. */
export async function sembrarAdmin(
  db: PrismaClient,
  datos: { nombre: string; email: string; password: string },
) {
  const email = datos.email.trim().toLowerCase();
  if (await db.user.findUnique({ where: { email } })) return false;
  const role = await db.role.findUniqueOrThrow({ where: { nombre: "ADMIN" } });
  await db.user.create({
    data: { nombre: datos.nombre, email, passwordHash: await hashPassword(datos.password), roleId: role.id },
  });
  return true;
}
