import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";

const EVENTOS_SENSIBLES = ["LOGIN_FALLIDO", "CUENTA_BLOQUEADA", "PASSWORD_CAMBIADA", "USUARIO_CREADO", "USUARIO_ACTUALIZADO", "RESPALDO_DESCARGADO", "SESIONES_CERRADAS", "CUENTA_DESBLOQUEADA"];

/** Lo que un administrador mira para saber si alguien está intentando entrar o si pasó algo raro. */
export async function resumenSeguridad(ahora = new Date()) {
  const hace24h = new Date(ahora.getTime() - 24 * 3_600_000);
  const hace1h = new Date(ahora.getTime() - 3_600_000);
  const [fallos24h, fallos1h, bloqueadas, usuarios, ultimosLogin, eventos] = await Promise.all([
    db.auditLog.count({ where: { accion: "LOGIN_FALLIDO", fecha: { gte: hace24h } } }),
    db.auditLog.count({ where: { accion: "LOGIN_FALLIDO", fecha: { gte: hace1h } } }),
    db.user.findMany({ where: { bloqueadoHasta: { gt: ahora } }, select: { id: true, nombre: true, email: true, bloqueadoHasta: true } }),
    db.user.findMany({ orderBy: { nombre: "asc" }, select: { id: true, nombre: true, email: true, activo: true, role: { select: { nombre: true } } } }),
    db.auditLog.groupBy({ by: ["userId"], where: { accion: "LOGIN" }, _max: { fecha: true } }),
    db.auditLog.findMany({
      where: { accion: { in: EVENTOS_SENSIBLES } },
      orderBy: { id: "desc" },
      take: 40,
      select: { id: true, accion: true, fecha: true, user: { select: { nombre: true } } },
    }),
  ]);
  const ultimo = new Map(ultimosLogin.map((l) => [l.userId, l._max.fecha]));
  return {
    fallos24h,
    fallos1h,
    alerta: fallos1h >= 10,
    bloqueadas,
    usuarios: usuarios.map((u) => ({ id: u.id, nombre: u.nombre, email: u.email, activo: u.activo, rol: u.role.nombre, ultimoIngreso: ultimo.get(u.id) ?? null })),
    eventos,
  };
}
export type ResumenSeguridad = Awaited<ReturnType<typeof resumenSeguridad>>;

/** Botón de emergencia: todas las sesiones abiertas dejan de valer (la de quien lo pulsa se renueva en la ruta). */
export async function cerrarTodasLasSesiones(actorId: number) {
  const { count } = await db.user.updateMany({ data: { sesionesDesde: new Date() } });
  await registrarAuditoria(db, { userId: actorId, accion: "SESIONES_CERRADAS", entidad: "User", entidadId: null, detalle: { usuarios: count } });
  return { usuarios: count };
}

export async function desbloquearCuenta(actorId: number, userId: number) {
  const u = await db.user.findUnique({ where: { id: userId } });
  if (!u) throw new ApiError(404, "Usuario no encontrado");
  await db.user.update({ where: { id: userId }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
  await registrarAuditoria(db, { userId: actorId, accion: "CUENTA_DESBLOQUEADA", entidad: "User", entidadId: userId });
}
