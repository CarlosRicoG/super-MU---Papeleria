import { SignJWT, jwtVerify } from "jose";

export const COOKIE_NAME = "mu_session";
export const SESSION_HORAS = 8;

export type SesionPayload = { uid: number; rol: string; nombre: string };

const SECRETO_DE_EJEMPLO = "cambia-esto-por-un-texto-aleatorio-de-32-o-mas-caracteres";

function clave() {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto || secreto.length < 32) throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
  if (secreto === SECRETO_DE_EJEMPLO) throw new Error("SESSION_SECRET sigue siendo el valor de ejemplo: cámbialo en .env");
  return new TextEncoder().encode(secreto);
}

export async function firmarToken(payload: SesionPayload) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HORAS}h`)
    .sign(clave());
}

/** ¿La sesión se emitió después de que el usuario invalidara las anteriores? Compara en segundos, como el `iat` del token. */
export function sesionVigente(sesion: { emitido: number }, sesionesDesde: Date | null | undefined) {
  return !sesionesDesde || sesion.emitido >= Math.floor(sesionesDesde.getTime() / 1000);
}

export async function verificarToken(token: string | undefined): Promise<(SesionPayload & { emitido: number }) | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave());
    if (typeof payload.uid !== "number" || typeof payload.rol !== "string" || typeof payload.nombre !== "string") {
      return null;
    }
    return { uid: payload.uid, rol: payload.rol, nombre: payload.nombre, emitido: typeof payload.iat === "number" ? payload.iat : 0 };
  } catch {
    return null;
  }
}
