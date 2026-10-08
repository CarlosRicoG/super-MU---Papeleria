import { NextResponse } from "next/server";
import { z } from "zod";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { presentar } from "@/modules/productos/service";
import { productosPopulares } from "@/modules/ventas/service";

const consulta = z.object({ limit: z.coerce.number().int().min(1).max(60).default(24) });

export const GET = conApi(async (req) => {
  await requireUser(req, "productos.ver");
  const { limit } = consulta.parse(Object.fromEntries(req.nextUrl.searchParams));
  return NextResponse.json({ products: (await productosPopulares(limit)).map(presentar) });
});
