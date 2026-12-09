import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { abonoSchema } from "@/modules/clientes/schema";
import { registrarAbono } from "@/modules/clientes/service";

export const POST = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "clientes.gestionar");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  const input = abonoSchema.parse(await leerJson(req));
  return NextResponse.json(await registrarAbono(actor.id, id, input), { status: 201 });
});
