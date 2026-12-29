import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { sesionVigente } from "@/lib/token";
import { avisos } from "@/modules/avisos/service";
import { iniciarSesion } from "@/modules/auth/service";
import { cerrarTodasLasSesiones, desbloquearCuenta, resumenSeguridad } from "@/modules/seguridad/service";
import { crearUsuario, resetDb } from "./helpers";

describe("centro de seguridad", () => {
  beforeEach(resetDb);

  it("resume los intentos fallidos y las cuentas bloqueadas, y permite desbloquear", async () => {
    const admin = await crearUsuario("ADMIN", "adm@test.com");
    const v = await crearUsuario("VENDEDOR", "v@test.com", "Clave1234");
    for (let i = 0; i < 5; i++) await expect(iniciarSesion("v@test.com", "x")).rejects.toThrow();
    const r = await resumenSeguridad();
    expect(r.fallos24h).toBe(5);
    expect(r.bloqueadas.map((b) => b.id)).toEqual([v.id]);
    await desbloquearCuenta(admin.id, v.id);
    expect((await resumenSeguridad()).bloqueadas).toHaveLength(0);
    await expect(iniciarSesion("v@test.com", "Clave1234")).resolves.toBeTruthy();
  });

  it("cerrar todas las sesiones invalida los tokens anteriores de todos y queda auditado", async () => {
    const admin = await crearUsuario("ADMIN", "adm@test.com");
    const antes = Math.floor(Date.now() / 1000) - 60;
    expect(sesionVigente({ emitido: antes }, (await db.user.findUniqueOrThrow({ where: { id: admin.id } })).sesionesDesde)).toBe(true);
    await cerrarTodasLasSesiones(admin.id);
    expect(sesionVigente({ emitido: antes }, (await db.user.findUniqueOrThrow({ where: { id: admin.id } })).sesionesDesde)).toBe(false);
    expect(await db.auditLog.count({ where: { accion: "SESIONES_CERRADAS" } })).toBe(1);
  });

  it("avisa cuando hay 10 o más fallos en la última hora", async () => {
    const admin = await crearUsuario("ADMIN");
    expect((await avisos()).items.some((i) => i.id === "seguridad")).toBe(false);
    await db.auditLog.createMany({ data: Array.from({ length: 10 }, () => ({ userId: admin.id, accion: "LOGIN_FALLIDO", entidad: "User", entidadId: admin.id })) });
    expect((await avisos()).items.find((i) => i.id === "seguridad")?.nivel).toBe("alta");
  });
});
