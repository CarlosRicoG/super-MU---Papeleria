import { NextResponse } from "next/server";
import { ApiError, conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { aCsv } from "@/modules/reportes/csv";
import { TIPOS_REPORTE, parametrosReporteSchema, type TipoReporte } from "@/modules/reportes/schema";
import { generarReporte } from "@/modules/reportes/service";

export const GET = conApi(async (req, ctx: { params: Promise<{ tipo: string }> }) => {
  await requireUser(req, "reportes.ver");
  const { tipo } = await ctx.params;
  if (!(TIPOS_REPORTE as readonly string[]).includes(tipo)) throw new ApiError(404, "Reporte no encontrado");

  const params = parametrosReporteSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const reporte = await generarReporte(tipo as TipoReporte, params);

  if (params.format === "csv") {
    const nombre = `reporte-${tipo}-${reporte.periodo.desde}_${reporte.periodo.hasta}.csv`;
    return new Response(aCsv(reporte), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nombre}"` },
    });
  }
  // En JSON se recorta la lista (los totales siguen siendo del conjunto completo).
  return NextResponse.json({ ...reporte, filas: reporte.filas.slice(0, params.limite) });
});
