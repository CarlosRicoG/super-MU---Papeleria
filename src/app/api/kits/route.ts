import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearKitSchema } from "@/modules/kits/schema";
import { crearKit, listarKits } from "@/modules/kits/service";

export const dynamic = "force-dynamic";

export const GET = conApi(async (req) => {
  await requireUser(req, "productos.ver");
  return NextResponse.json({ kits: await listarKits() });
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "productos.editar");
  const input = crearKitSchema.parse(await leerJson(req));
  return NextResponse.json({ kit: await crearKit(actor.id, input) }, { status: 201 });
});
