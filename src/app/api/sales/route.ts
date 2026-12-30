import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { sinCostos } from "@/lib/costos";
import { tienePermiso } from "@/lib/permisos";
import { crearVentaSchema, listarVentasSchema } from "@/modules/ventas/schema";
import { crearVenta, listarVentas } from "@/modules/ventas/service";

export const GET = conApi(async (req) => {
  const u = await requireUser(req, "ventas.ver_propias");
  const filtros = listarVentasSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const datos = await listarVentas(filtros, tienePermiso(u.role.nombre, "ventas.ver_todas") ? undefined : u.id);
  return NextResponse.json(tienePermiso(u.role.nombre, "reportes.ver") ? datos : sinCostos(datos));
});

export const POST = conApi(async (req) => {
  const u = await requireUser(req, "ventas.crear");
  const input = crearVentaSchema.parse(await leerJson(req));
  const sale = await crearVenta(u.id, input, u.role.nombre);
  return NextResponse.json({ sale: tienePermiso(u.role.nombre, "reportes.ver") ? sale : sinCostos(sale) }, { status: 201 });
});
