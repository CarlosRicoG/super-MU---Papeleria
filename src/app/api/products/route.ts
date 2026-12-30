import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { sinCostos } from "@/lib/costos";
import { tienePermiso } from "@/lib/permisos";
import { crearProductoSchema, listarProductosSchema } from "@/modules/productos/schema";
import { crearProducto, listarProductos } from "@/modules/productos/service";

export const GET = conApi(async (req) => {
  const u = await requireUser(req, "productos.consultar");
  const filtros = listarProductosSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const datos = await listarProductos(filtros);
  return NextResponse.json(tienePermiso(u.role.nombre, "productos.ver") ? datos : sinCostos(datos));
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "productos.editar");
  const input = crearProductoSchema.parse(await leerJson(req));
  return NextResponse.json({ product: await crearProducto(actor.id, input) }, { status: 201 });
});
