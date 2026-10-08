import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { listarMovimientosSchema } from "@/modules/inventario/schema";
import { listarMovimientos } from "@/modules/inventario/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "inventario.gestionar");
  const filtros = listarMovimientosSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return NextResponse.json(await listarMovimientos(filtros));
});
