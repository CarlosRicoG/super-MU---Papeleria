import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { conciliacion, conciliacionSchema } from "@/modules/caja/conciliacion";

export const dynamic = "force-dynamic";

export const GET = conApi(async (req) => {
  await requireUser(req, "caja.operar");
  const { desde, hasta } = conciliacionSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return NextResponse.json(await conciliacion(desde, hasta));
});
