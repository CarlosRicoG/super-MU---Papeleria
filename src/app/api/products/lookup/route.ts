import { NextResponse } from "next/server";
import { ApiError, conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { buscarPorCodigo } from "@/modules/ventas/service";
import { presentar } from "@/modules/productos/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "productos.ver");
  const codigo = (req.nextUrl.searchParams.get("code") ?? "").trim();
  if (!codigo) throw new ApiError(400, "Escribe o escanea un código");
  return NextResponse.json({ product: presentar(await buscarPorCodigo(codigo)) });
});
