import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { actualizarCategoriaSchema } from "@/modules/categorias/schema";
import { actualizarCategoria } from "@/modules/categorias/service";

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "productos.editar");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) throw new ApiError(400, "Id inválido");
  const input = actualizarCategoriaSchema.parse(await leerJson(req));
  return NextResponse.json({ category: await actualizarCategoria(actor.id, id, input) });
});
