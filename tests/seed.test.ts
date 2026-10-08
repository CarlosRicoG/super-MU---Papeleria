import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { CATEGORIAS_BASE, ROLES_BASE, sembrarAdmin, sembrarBase } from "../prisma/seed-base";
import { resetDb } from "./helpers";

describe("seed", () => {
  beforeEach(async () => {
    await resetDb();
    await db.role.deleteMany();
    await db.category.deleteMany();
  });

  it("crea el rol ADMIN y las categorías base, y es idempotente", async () => {
    await sembrarBase(db);
    await sembrarBase(db);
    const roles = await db.role.findMany({ orderBy: { id: "asc" } });
    expect(roles.map((r) => r.nombre)).toEqual([...ROLES_BASE]);
    expect(await db.category.count()).toBe(CATEGORIAS_BASE.length);
  });

  it("crea un único administrador y no lo duplica", async () => {
    await sembrarBase(db);
    const datos = { nombre: "Administrador", email: "admin@supermu.com", password: "Admin12345" };
    expect(await sembrarAdmin(db, datos)).toBe(true);
    expect(await sembrarAdmin(db, datos)).toBe(false);
    const admins = await db.user.findMany({ where: { role: { nombre: "ADMIN" } }, include: { role: true } });
    expect(admins).toHaveLength(1);
    expect(admins[0].passwordHash).not.toBe(datos.password);
  });
});
