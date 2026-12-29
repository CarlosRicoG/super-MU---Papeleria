import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearPromoSchema } from "@/modules/promociones/schema";
import { crearPromo, listarPromos, promosVigentes } from "@/modules/promociones/service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** `?vigentes=1` es lo que usa el punto de venta; la lista completa es para quien administra promociones. */
export const GET = conApi(async (req) => {
  if (req.nextUrl.searchParams.get("vigentes") === "1") {
    await requireUser(req, "ventas.crear");
    return NextResponse.json({ promos: await promosVigentes(db) });
  }
  await requireUser(req, "productos.editar");
  return NextResponse.json({ promos: await listarPromos() });
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "productos.editar");
  const input = crearPromoSchema.parse(await leerJson(req));
  return NextResponse.json({ promo: await crearPromo(actor.id, input) }, { status: 201 });
});
