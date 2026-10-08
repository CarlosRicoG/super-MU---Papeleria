import { NextResponse } from "next/server";
import { ApiError, conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { importarProductos } from "@/modules/productos/importar";

const MAX_BYTES = 2 * 1024 * 1024;

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "productos.editar");
  const crudo = await req.text();
  if (crudo.length > MAX_BYTES) throw new ApiError(400, "El archivo es demasiado grande (máximo 2 MB)");

  let csv = crudo;
  if ((req.headers.get("content-type") ?? "").includes("json")) {
    try {
      const cuerpo = JSON.parse(crudo);
      csv = typeof cuerpo?.csv === "string" ? cuerpo.csv : "";
    } catch {
      throw new ApiError(400, "Cuerpo JSON inválido");
    }
  }
  return NextResponse.json(await importarProductos(actor.id, csv));
});
