import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { actualizarUsuarioSchema } from "@/modules/usuarios/schema";
import { actualizarUsuario } from "@/modules/usuarios/service";

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "admin.usuarios");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, "Id inválido");
  const input = actualizarUsuarioSchema.parse(await leerJson(req));
  return NextResponse.json({ user: await actualizarUsuario(actor.id, id, input) });
});
