import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearCategoriaSchema } from "@/modules/categorias/schema";
import { crearCategoria, listarCategorias } from "@/modules/categorias/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "productos.consultar");
  return NextResponse.json({ categories: await listarCategorias() });
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "productos.editar");
  const input = crearCategoriaSchema.parse(await leerJson(req));
  return NextResponse.json({ category: await crearCategoria(actor.id, input) }, { status: 201 });
});
