import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { actualizarPromoSchema } from "@/modules/promociones/schema";
import { activarPromo } from "@/modules/promociones/service";

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "productos.editar");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  const { activo } = actualizarPromoSchema.parse(await leerJson(req));
  return NextResponse.json({ promo: await activarPromo(actor.id, id, activo) });
});
