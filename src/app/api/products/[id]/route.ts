import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT, actualizarProductoSchema } from "@/modules/productos/schema";
import { actualizarProducto, obtenerProducto } from "@/modules/productos/service";

function leerId(crudo: string) {
  const id = Number(crudo);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  return id;
}

export const GET = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(req, "productos.ver");
  return NextResponse.json({ product: await obtenerProducto(leerId((await ctx.params).id)) });
});

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "productos.editar");
  const id = leerId((await ctx.params).id);
  const cuerpo = await leerJson(req);
  if (cuerpo && typeof cuerpo === "object" && ("stockActual" in cuerpo || "stockInicial" in cuerpo)) {
    throw new ApiError(400, "El stock no se edita directamente: usa un ajuste de inventario");
  }
  const input = actualizarProductoSchema.parse(cuerpo);
  return NextResponse.json({ product: await actualizarProducto(actor.id, id, input) });
});
