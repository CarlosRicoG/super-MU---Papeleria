import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { aplicarSesion } from "@/lib/cookie";
import { excedido, limpiarFallos, origenDe, registrarFallo } from "@/lib/limite-intentos";
import { loginSchema } from "@/modules/auth/schema";
import { iniciarSesion } from "@/modules/auth/service";

// En pruebas no se aplica: todas las peticiones comparten el mismo origen.
const limitar = process.env.NODE_ENV !== "test";

export const POST = conApi(async (req) => {
  const origen = origenDe(req);
  if (limitar && excedido(origen)) throw new ApiError(429, "Demasiados intentos fallidos desde este equipo. Espera unos minutos");
  const { email, password } = loginSchema.parse(await leerJson(req));
  let sesion;
  try {
    sesion = await iniciarSesion(email, password);
  } catch (e) {
    if (limitar && e instanceof ApiError && (e.status === 401 || e.status === 423)) registrarFallo(origen);
    throw e;
  }
  limpiarFallos(origen);
  const res = NextResponse.json({ user: sesion.user });
  aplicarSesion(res, sesion.token);
  return res;
});
