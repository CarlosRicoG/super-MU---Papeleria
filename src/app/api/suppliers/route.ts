import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearProveedorSchema, listarProveedoresSchema } from "@/modules/proveedores/schema";
import { crearProveedor, listarProveedores } from "@/modules/proveedores/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "proveedores.gestionar");
  const filtros = listarProveedoresSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return NextResponse.json(await listarProveedores(filtros));
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "proveedores.gestionar");
  const input = crearProveedorSchema.parse(await leerJson(req));
  return NextResponse.json({ supplier: await crearProveedor(actor.id, input) }, { status: 201 });
});
