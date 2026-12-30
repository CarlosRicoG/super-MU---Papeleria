import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { aplicarMargenesSchema, aplicarPrecios } from "@/modules/margenes/service";

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "productos.editar");
  const { items } = aplicarMargenesSchema.parse(await leerJson(req));
  return NextResponse.json(await aplicarPrecios(actor.id, items));
});
