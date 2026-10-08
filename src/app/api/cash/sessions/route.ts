import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { listarSesionesSchema } from "@/modules/caja/schema";
import { listarSesiones } from "@/modules/caja/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "caja.operar");
  return NextResponse.json(await listarSesiones(listarSesionesSchema.parse(Object.fromEntries(req.nextUrl.searchParams))));
});
