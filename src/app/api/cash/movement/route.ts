import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { movimientoCajaSchema } from "@/modules/caja/schema";
import { movimientoCaja } from "@/modules/caja/service";

export const POST = conApi(async (req) => {
  const u = await requireUser(req, "caja.operar");
  const input = movimientoCajaSchema.parse(await leerJson(req));
  return NextResponse.json(await movimientoCaja(u.id, input), { status: 201 });
});
