import { NextResponse } from "next/server";
import { z } from "zod";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { sinCostos } from "@/lib/costos";
import { tienePermiso } from "@/lib/permisos";
import { presentar } from "@/modules/productos/service";
import { productosPopulares } from "@/modules/ventas/service";

const consulta = z.object({ limit: z.coerce.number().int().min(1).max(60).default(24) });

export const GET = conApi(async (req) => {
  const u = await requireUser(req, "productos.consultar");
  const { limit } = consulta.parse(Object.fromEntries(req.nextUrl.searchParams));
  const products = (await productosPopulares(limit)).map(presentar);
  return NextResponse.json({ products: tienePermiso(u.role.nombre, "productos.ver") ? products : sinCostos(products) });
});
