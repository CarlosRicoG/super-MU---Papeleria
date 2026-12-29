import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { resumenDelDia } from "@/modules/avisos/resumen";

export const dynamic = "force-dynamic";

/** Resumen del día en texto, para compartirlo por WhatsApp. Trae cifras del negocio: exige poder ver el dashboard. */
export const GET = conApi(async (req) => {
  await requireUser(req, "dashboard.ver");
  const { texto } = await resumenDelDia();
  return NextResponse.json({ texto });
});
