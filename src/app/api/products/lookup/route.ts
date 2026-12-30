import { NextResponse } from "next/server";
import { ApiError, conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { sinCostos } from "@/lib/costos";
import { tienePermiso } from "@/lib/permisos";
import { buscarPorCodigo } from "@/modules/ventas/service";
import { presentar } from "@/modules/productos/service";

export const GET = conApi(async (req) => {
  const u = await requireUser(req, "productos.consultar");
  const codigo = (req.nextUrl.searchParams.get("code") ?? "").trim();
  if (!codigo) throw new ApiError(400, "Escribe o escanea un código");
  const product = presentar(await buscarPorCodigo(codigo));
  return NextResponse.json({ product: tienePermiso(u.role.nombre, "productos.ver") ? product : sinCostos(product) });
});
