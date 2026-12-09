import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearClienteSchema, listarClientesSchema } from "@/modules/clientes/schema";
import { crearCliente, listarClientes } from "@/modules/clientes/service";

// Quien vende necesita ver y crear clientes desde la pantalla de venta.
export const GET = conApi(async (req) => {
  await requireUser(req, "ventas.crear");
  const filtros = listarClientesSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return NextResponse.json(await listarClientes(filtros));
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "ventas.crear");
  const input = crearClienteSchema.parse(await leerJson(req));
  return NextResponse.json({ customer: await crearCliente(actor.id, input) }, { status: 201 });
});
