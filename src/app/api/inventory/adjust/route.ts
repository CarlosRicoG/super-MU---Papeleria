import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { ajusteManualSchema, conteoFisicoSchema } from "@/modules/inventario/schema";
import { ajustarInventario, ajustarPorConteo } from "@/modules/inventario/service";

/** Dos formas: { productId, tipo, motivo, cantidad, observacion } o { productId, stockContado, observacion } (conteo físico). */
export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "inventario.gestionar");
  const cuerpo = await leerJson(req);
  const esConteo = cuerpo !== null && typeof cuerpo === "object" && "stockContado" in cuerpo;
  const resultado = esConteo
    ? await ajustarPorConteo(actor.id, conteoFisicoSchema.parse(cuerpo))
    : await ajustarInventario(actor.id, ajusteManualSchema.parse(cuerpo));
  return NextResponse.json(resultado, { status: 201 });
});
