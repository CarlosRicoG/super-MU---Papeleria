import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { guardarMetaSchema } from "@/modules/metas/schema";
import { claveMes, guardarMeta, progresoMeta } from "@/modules/metas/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "dashboard.ver");
  return NextResponse.json(await progresoMeta());
});

export const PUT = conApi(async (req) => {
  const actor = await requireUser(req, "reportes.ver");
  const { mes, ventas } = guardarMetaSchema.parse(await leerJson(req));
  await guardarMeta(actor.id, mes ?? claveMes(new Date()), ventas);
  return NextResponse.json(await progresoMeta());
});
