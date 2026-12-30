import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { margenesEnRiesgo, OBJETIVO_POR_DEFECTO } from "@/modules/margenes/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "productos.editar");
  const objetivo = Number(req.nextUrl.searchParams.get("objetivo") ?? OBJETIVO_POR_DEFECTO);
  return NextResponse.json(await margenesEnRiesgo(objetivo));
});
