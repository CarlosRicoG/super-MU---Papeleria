import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { devolucionSchema } from "@/modules/ventas/schema";
import { devolverVenta } from "@/modules/ventas/service";

export const POST = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req, "ventas.anular");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  const input = devolucionSchema.parse(await leerJson(req));
  return NextResponse.json({ sale: await devolverVenta(u.id, id, input) }, { status: 201 });
});
