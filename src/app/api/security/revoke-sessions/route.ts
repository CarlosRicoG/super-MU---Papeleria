import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { aplicarSesion } from "@/lib/cookie";
import { requireUser } from "@/lib/guard";
import { firmarToken } from "@/lib/token";
import { cerrarTodasLasSesiones } from "@/modules/seguridad/service";

/** Emergencia: cierra las sesiones de TODOS. La de quien lo ejecuta se renueva para no sacarlo. */
export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "admin.usuarios");
  const r = await cerrarTodasLasSesiones(actor.id);
  const res = NextResponse.json(r);
  aplicarSesion(res, await firmarToken({ uid: actor.id, rol: actor.role.nombre, nombre: actor.nombre }));
  return res;
});
