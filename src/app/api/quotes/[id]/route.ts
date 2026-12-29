import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { MAX_INT } from "@/lib/zod-utils";
import { cambiarEstadoSchema } from "@/modules/cotizaciones/schema";
import { cancelarCotizacion, cotizacionParaVender, obtenerCotizacion } from "@/modules/cotizaciones/service";

const leerId = (crudo: string) => {
  const id = Number(crudo);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  return id;
};

/** `?paraVender=1` devuelve los productos con precio y stock de hoy, listos para cargar en el punto de venta. */
export const GET = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(req, "ventas.crear");
  const id = leerId((await ctx.params).id);
  if (req.nextUrl.searchParams.get("paraVender") === "1") return NextResponse.json({ quote: await cotizacionParaVender(id) });
  return NextResponse.json({ quote: await obtenerCotizacion(id) });
});

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req, "ventas.crear");
  cambiarEstadoSchema.parse(await leerJson(req));
  return NextResponse.json({ quote: await cancelarCotizacion(u.id, leerId((await ctx.params).id)) });
});
