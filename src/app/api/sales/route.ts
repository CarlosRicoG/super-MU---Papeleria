import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { tienePermiso } from "@/lib/permisos";
import { crearVentaSchema, listarVentasSchema } from "@/modules/ventas/schema";
import { crearVenta, listarVentas } from "@/modules/ventas/service";

export const GET = conApi(async (req) => {
  const u = await requireUser(req, "ventas.ver_propias");
  const filtros = listarVentasSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return NextResponse.json(await listarVentas(filtros, tienePermiso(u.role.nombre, "ventas.ver_todas") ? undefined : u.id));
});

export const POST = conApi(async (req) => {
  const u = await requireUser(req, "ventas.crear");
  const input = crearVentaSchema.parse(await leerJson(req));
  return NextResponse.json({ sale: await crearVenta(u.id, input) }, { status: 201 });
});
