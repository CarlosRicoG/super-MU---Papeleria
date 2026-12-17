import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/hash";
import { firmarToken } from "@/lib/token";

const MAX_INTENTOS = 5;
const BLOQUEO_MINUTOS = 15;
const MENSAJE_CREDENCIALES = "Correo o contraseña incorrectos";

/** El usuario cambia su propia contraseña: exige la actual y no admite repetirla. */
export async function cambiarPassword(userId: number, actual: string, nueva: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(actual, user.passwordHash))) throw new ApiError(400, "La contraseña actual no es correcta");
  if (actual === nueva) throw new ApiError(400, "La nueva contraseña debe ser distinta de la actual");
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(nueva), sesionesDesde: new Date() } });
  await registrarAuditoria(db, { userId, accion: "PASSWORD_CAMBIADA", entidad: "User", entidadId: userId });
}

export const normalizarEmail = (email: string) => email.trim().toLowerCase();

let hashFalso: Promise<string> | null = null;
const obtenerHashFalso = () => (hashFalso ??= hashPassword("contraseña-falsa"));

export async function iniciarSesion(emailCrudo: string, password: string) {
  const email = normalizarEmail(emailCrudo);
  const user = await db.user.findUnique({ where: { email }, include: { role: true } });

  if (!user) {
    await verifyPassword(password, await obtenerHashFalso()); // mismo costo que un login real
    throw new ApiError(401, MENSAJE_CREDENCIALES);
  }

  if (user.bloqueadoHasta && user.bloqueadoHasta > new Date()) {
    throw new ApiError(423, "Cuenta bloqueada temporalmente por demasiados intentos. Intenta en unos minutos");
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    // Incremento atómico: resiste intentos simultáneos.
    const { intentosFallidos } = await db.user.update({
      where: { id: user.id },
      data: { intentosFallidos: { increment: 1 } },
      select: { intentosFallidos: true },
    });
    if (intentosFallidos >= MAX_INTENTOS) {
      await db.user.update({
        where: { id: user.id },
        data: { intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + BLOQUEO_MINUTOS * 60_000) },
      });
    }
    throw new ApiError(401, MENSAJE_CREDENCIALES);
  }

  if (!user.activo) throw new ApiError(403, "Tu usuario está desactivado. Habla con el administrador");

  await db.user.update({ where: { id: user.id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
  await registrarAuditoria(db, { userId: user.id, accion: "LOGIN", entidad: "User", entidadId: user.id });

  const token = await firmarToken({ uid: user.id, rol: user.role.nombre, nombre: user.nombre });
  return { token, user: { id: user.id, nombre: user.nombre, email: user.email, rol: user.role.nombre } };
}
