import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { abrirCajaSchema } from "@/modules/caja/schema";
import { abrirCaja } from "@/modules/caja/service";

export const POST = conApi(async (req) => {
  const u = await requireUser(req, "caja.operar");
  const { montoInicial } = abrirCajaSchema.parse(await leerJson(req));
  return NextResponse.json({ session: await abrirCaja(u.id, montoInicial) }, { status: 201 });
});
