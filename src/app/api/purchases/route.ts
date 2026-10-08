import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearCompraSchema, listarComprasSchema } from "@/modules/compras/schema";
import { crearCompra, listarCompras } from "@/modules/compras/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "compras.gestionar");
  return NextResponse.json(await listarCompras(listarComprasSchema.parse(Object.fromEntries(req.nextUrl.searchParams))));
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "compras.gestionar");
  const input = crearCompraSchema.parse(await leerJson(req));
  return NextResponse.json({ purchase: await crearCompra(actor.id, input) }, { status: 201 });
});
