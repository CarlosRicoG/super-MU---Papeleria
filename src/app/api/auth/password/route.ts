import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { aplicarSesion } from "@/lib/cookie";
import { requireUser } from "@/lib/guard";
import { firmarToken } from "@/lib/token";
import { cambiarPasswordSchema } from "@/modules/auth/schema";
import { cambiarPassword } from "@/modules/auth/service";

/** Cambia la contraseña y cierra las demás sesiones abiertas; esta se renueva para no sacar a quien la cambió. */
export const POST = conApi(async (req) => {
  const u = await requireUser(req);
  const { actual, nueva } = cambiarPasswordSchema.parse(await leerJson(req));
  await cambiarPassword(u.id, actual, nueva);
  const res = NextResponse.json({ ok: true });
  aplicarSesion(res, await firmarToken({ uid: u.id, rol: u.role.nombre, nombre: u.nombre }));
  return res;
});
