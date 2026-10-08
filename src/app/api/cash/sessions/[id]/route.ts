import { NextResponse } from "next/server";
import { ApiError, conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { obtenerSesion } from "@/modules/caja/service";

export const GET = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(req, "caja.operar");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  return NextResponse.json(await obtenerSesion(id));
});
