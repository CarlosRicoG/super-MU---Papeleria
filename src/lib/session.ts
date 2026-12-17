import { cookies } from "next/headers";
import { db } from "./db";
import { COOKIE_NAME, sesionVigente, verificarToken } from "./token";

/** Para páginas (server components): usuario activo de la sesión o null. */
export async function getUsuarioActual() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const sesion = await verificarToken(token);
  if (!sesion) return null;
  const user = await db.user.findUnique({ where: { id: sesion.uid }, include: { role: true } });
  return user && user.activo && sesionVigente(sesion, user.sesionesDesde) ? user : null;
}
