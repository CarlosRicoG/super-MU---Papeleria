import { NextResponse } from "next/server";
import { ApiError, conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { sinCostos } from "@/lib/costos";
import { tienePermiso } from "@/lib/permisos";
import { MAX_INT } from "@/lib/zod-utils";
import { obtenerVenta } from "@/modules/ventas/service";

export const GET = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req, "ventas.ver_propias");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) throw new ApiError(400, "Id inválido");
  const sale = await obtenerVenta(id, tienePermiso(u.role.nombre, "ventas.ver_todas") ? undefined : u.id);
  return NextResponse.json({ sale: tienePermiso(u.role.nombre, "reportes.ver") ? sale : sinCostos(sale) });
});
