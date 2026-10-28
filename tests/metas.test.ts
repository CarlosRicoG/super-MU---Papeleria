import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as leer, PUT as guardar } from "@/app/api/goals/route";
import { guardarMeta, progresoMeta } from "@/modules/metas/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const HOY = new Date(2026, 9, 10, 15, 0, 0); // 10 de octubre: día 10 de 31

let nro = 0;
async function venta(userId: number, fecha: Date, total: number, estado = "COMPLETADA") {
  return db.sale.create({ data: { nro: ++nro, userId, fecha, subtotal: total, total, ganancia: Math.round(total * 0.3), estado } });
}

describe("metas de venta", () => {
  beforeEach(async () => {
    await resetDb();
    nro = 0;
  });

  it("sin meta devuelve lo vendido y una sugerencia basada en los 3 meses anteriores", async () => {
    const admin = await crearUsuario("ADMIN");
    await venta(admin.id, new Date(2026, 6, 15), 1_000_000); // jul
    await venta(admin.id, new Date(2026, 7, 15), 2_000_000); // ago
    await venta(admin.id, new Date(2026, 8, 15), 3_000_000); // sep
    await venta(admin.id, new Date(2026, 9, 5), 400_000); // oct
    const p = await progresoMeta(HOY);
    expect(p).toMatchObject({ mes: "2026-10", meta: null, vendido: 400_000 });
    expect(p.sugerida).toBe(2_100_000); // promedio 2.000.000 * 1,05
  });

  it("calcula avance, ritmo esperado, proyección y lo necesario por día", async () => {
    const admin = await crearUsuario("ADMIN");
    await guardarMeta(admin.id, "2026-10", 3_100_000);
    await venta(admin.id, new Date(2026, 9, 3), 600_000);
    await venta(admin.id, new Date(2026, 9, 9), 300_000);
    await venta(admin.id, new Date(2026, 9, 9), 999_999, "ANULADA"); // no cuenta
    await venta(admin.id, new Date(2026, 8, 30), 5_000_000); // mes anterior: no cuenta
    const p = await progresoMeta(HOY);
    expect(p).toMatchObject({ meta: 3_100_000, vendido: 900_000, faltan: 2_200_000, estado: "ATRASADA", diasRestantes: 21 });
    expect(p.porcentaje).toBe(29);
    expect(p.esperadoAlDia).toBe(1_000_000); // 3.100.000 * 10/31
    expect(p.proyeccion).toBe(2_790_000); // 900.000 / 10 * 31
    expect(p.necesarioPorDia).toBe(104_762); // 2.200.000 / 21, redondeado hacia arriba
  });

  it("estado ADELANTE si va por encima del ritmo y CUMPLIDA al alcanzar la meta (sin pasar de 100 barras)", async () => {
    const admin = await crearUsuario("ADMIN");
    await guardarMeta(admin.id, "2026-10", 1_000_000);
    await venta(admin.id, new Date(2026, 9, 4), 500_000);
    expect((await progresoMeta(HOY)).estado).toBe("ADELANTE");
    await venta(admin.id, new Date(2026, 9, 6), 700_000);
    const p = await progresoMeta(HOY);
    expect(p).toMatchObject({ estado: "CUMPLIDA", faltan: 0, porcentaje: 120, necesarioPorDia: 0 });
  });

  it("actualizar la meta del mes reemplaza la anterior y queda en auditoría", async () => {
    const admin = await crearUsuario("ADMIN");
    await guardarMeta(admin.id, "2026-10", 1_000_000);
    await guardarMeta(admin.id, "2026-10", 2_000_000);
    expect(await db.meta.count()).toBe(1);
    expect((await progresoMeta(HOY)).meta).toBe(2_000_000);
    expect(await db.auditLog.count({ where: { accion: "META_GUARDADA" } })).toBe(2);
  });

  it("el último día del mes no divide por cero y no hay días restantes", async () => {
    const admin = await crearUsuario("ADMIN");
    await guardarMeta(admin.id, "2026-10", 1_000_000);
    await venta(admin.id, new Date(2026, 9, 20), 400_000);
    const p = await progresoMeta(new Date(2026, 9, 31, 20, 0, 0));
    expect(p).toMatchObject({ diasRestantes: 0, faltan: 600_000, necesarioPorDia: 600_000 });
  });

  it("la API exige sesión, valida el valor y guarda la meta", async () => {
    const admin = await crearUsuario("ADMIN");
    const cookie = await cookieDe(admin);
    expect((await leer(peticion("/api/goals"))).status).toBe(401);
    expect((await guardar(peticion("/api/goals", { method: "PUT", body: { ventas: 1_000_000 } }))).status).toBe(401);
    for (const ventas of [0, -5, 1.5, "mucho", 3_000_000_000]) {
      expect((await guardar(peticion("/api/goals", { method: "PUT", cookie, body: { ventas } }))).status, String(ventas)).toBe(400);
    }
    expect((await guardar(peticion("/api/goals", { method: "PUT", cookie, body: { ventas: 5_000_000, mes: "2026-13" } }))).status).toBe(400);
    const ok = await guardar(peticion("/api/goals", { method: "PUT", cookie, body: { ventas: 5_000_000 } }));
    expect(ok.status).toBe(200);
    const res = await leer(peticion("/api/goals", { cookie }));
    expect((await res.json()).meta).toBe(5_000_000);
  });
});
