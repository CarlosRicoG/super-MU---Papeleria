import type { NextRequest } from "next/server";
import { ApiError } from "./api";
import { db } from "./db";
import { tienePermiso, type Permiso } from "./permisos";
import { COOKIE_NAME, sesionVigente, verificarToken } from "./token";

/** Exige sesión válida (y permiso opcional). Recarga el usuario para respetar desactivaciones. */
export async function requireUser(req: NextRequest, permiso?: Permiso) {
  const sesion = await verificarToken(req.cookies.get(COOKIE_NAME)?.value);
  if (!sesion) throw new ApiError(401, "No autenticado");
  const user = await db.user.findUnique({ where: { id: sesion.uid }, include: { role: true } });
  if (!user || !user.activo || !sesionVigente(sesion, user.sesionesDesde)) throw new ApiError(401, "No autenticado");
  if (permiso && !tienePermiso(user.role.nombre, permiso)) {
    throw new ApiError(403, "No tienes permiso para realizar esta acción");
  }
  return user;
}
