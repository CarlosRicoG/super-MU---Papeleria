import { NextResponse } from "next/server";
import { ApiError, conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { eliminarGasto } from "@/modules/caja/service";

export const DELETE = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req, "gastos.gestionar");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  return NextResponse.json(await eliminarGasto(u.id, id));
});
