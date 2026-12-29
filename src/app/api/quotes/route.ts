import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearCotizacionSchema, listarCotizacionesSchema } from "@/modules/cotizaciones/schema";
import { crearCotizacion, listarCotizaciones } from "@/modules/cotizaciones/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "ventas.crear");
  return NextResponse.json(await listarCotizaciones(listarCotizacionesSchema.parse(Object.fromEntries(req.nextUrl.searchParams))));
});

export const POST = conApi(async (req) => {
  const u = await requireUser(req, "ventas.crear");
  const input = crearCotizacionSchema.parse(await leerJson(req));
  return NextResponse.json({ quote: await crearCotizacion(u.id, input) }, { status: 201 });
});
