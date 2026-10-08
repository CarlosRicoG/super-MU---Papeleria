import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { cerrarCajaSchema } from "@/modules/caja/schema";
import { cerrarCaja } from "@/modules/caja/service";

export const POST = conApi(async (req) => {
  const u = await requireUser(req, "caja.operar");
  const { efectivoContado } = cerrarCajaSchema.parse(await leerJson(req));
  return NextResponse.json(await cerrarCaja(u.id, efectivoContado));
});
