import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { actualizarProveedorSchema } from "@/modules/proveedores/schema";
import { actualizarProveedor, obtenerProveedor } from "@/modules/proveedores/service";

function leerId(crudo: string) {
  const id = Number(crudo);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  return id;
}

export const GET = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(req, "proveedores.gestionar");
  return NextResponse.json({ supplier: await obtenerProveedor(leerId((await ctx.params).id)) });
});

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "proveedores.gestionar");
  const id = leerId((await ctx.params).id);
  const input = actualizarProveedorSchema.parse(await leerJson(req));
  return NextResponse.json({ supplier: await actualizarProveedor(actor.id, id, input) });
});
