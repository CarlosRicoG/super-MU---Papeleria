import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { conteoMasivoSchema } from "@/modules/inventario/schema";
import { ajustarConteoMasivo } from "@/modules/inventario/service";

/** Hoja de conteo físico: { observacion, items: [{ productId, stockContado }] }. */
export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "inventario.gestionar");
  const resultado = await ajustarConteoMasivo(actor.id, conteoMasivoSchema.parse(await leerJson(req)));
  return NextResponse.json(resultado, { status: 201 });
});
