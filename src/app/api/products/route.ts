import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearProductoSchema, listarProductosSchema } from "@/modules/productos/schema";
import { crearProducto, listarProductos } from "@/modules/productos/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "productos.ver");
  const filtros = listarProductosSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return NextResponse.json(await listarProductos(filtros));
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "productos.editar");
  const input = crearProductoSchema.parse(await leerJson(req));
  return NextResponse.json({ product: await crearProducto(actor.id, input) }, { status: 201 });
});
