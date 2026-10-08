import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { cajaActual } from "@/modules/caja/service";

export const GET = conApi(async (req) => {
  const u = await requireUser(req, "caja.operar");
  return NextResponse.json(await cajaActual(u.id));
});
