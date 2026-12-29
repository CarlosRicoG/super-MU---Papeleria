import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/hash";
import { COOKIE_NAME, firmarToken } from "@/lib/token";
import { sembrarBase } from "../prisma/seed-base";

export async function resetDb() {
  await db.$transaction([
    db.meta.deleteMany(),
    db.auditLog.deleteMany(),
    db.quoteItem.deleteMany(),
    db.quote.deleteMany(),
    db.promotion.deleteMany(),
    db.customerPayment.deleteMany(),
    db.salePayment.deleteMany(),
    db.saleItem.deleteMany(),
    db.sale.deleteMany(),
    db.customer.deleteMany(),
    db.cashEntry.deleteMany(),
    db.cashSession.deleteMany(),
    db.purchasePayment.deleteMany(),
    db.purchaseItem.deleteMany(),
    db.purchase.deleteMany(),
    db.inventoryMovement.deleteMany(),
    db.kitItem.deleteMany(),
    db.product.deleteMany(),
    db.supplier.deleteMany(),
    db.category.deleteMany(),
    db.user.deleteMany(),
    db.role.deleteMany(),
  ]);
  await sembrarBase(db);
}

/** `ADMIN` es el rol real. Cualquier otro nombre (p. ej. "LIMITADO") se crea al vuelo y no tiene permisos. */
export async function rolPorNombre(nombre: string) {
  return db.role.upsert({ where: { nombre }, update: {}, create: { nombre } });
}

export async function crearUsuario(
  rol: string = "ADMIN",
  email = `${rol.toLowerCase()}@test.com`,
  password = "Clave1234",
) {
  const role = await rolPorNombre(rol);
  return db.user.create({
    data: { nombre: `Test ${rol}`, email, passwordHash: await hashPassword(password), roleId: role.id },
    include: { role: true },
  });
}

export async function cookieDe(user: { id: number; nombre: string; role: { nombre: string } }) {
  const token = await firmarToken({ uid: user.id, rol: user.role.nombre, nombre: user.nombre });
  return `${COOKIE_NAME}=${token}`;
}

export function peticion(url: string, opts: { method?: string; body?: unknown; cookie?: string } = {}) {
  return new NextRequest(`http://localhost${url}`, {
    method: opts.method ?? "GET",
    headers: { "content-type": "application/json", ...(opts.cookie ? { cookie: opts.cookie } : {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}
