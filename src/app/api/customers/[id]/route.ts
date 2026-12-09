import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { actualizarClienteSchema } from "@/modules/clientes/schema";
import { actualizarCliente, obtenerCliente } from "@/modules/clientes/service";

function leerId(crudo: string) {
  const id = Number(crudo);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  return id;
}

export const GET = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(req, "clientes.gestionar");
  return NextResponse.json({ customer: await obtenerCliente(leerId((await ctx.params).id)) });
});

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "clientes.gestionar");
  const id = leerId((await ctx.params).id);
  const input = actualizarClienteSchema.parse(await leerJson(req));
  return NextResponse.json({ customer: await actualizarCliente(actor.id, id, input) });
});
