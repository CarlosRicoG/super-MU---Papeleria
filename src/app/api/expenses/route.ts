import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearGastoSchema, listarGastosSchema } from "@/modules/caja/schema";
import { crearGasto, listarGastos } from "@/modules/caja/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "gastos.gestionar");
  return NextResponse.json(await listarGastos(listarGastosSchema.parse(Object.fromEntries(req.nextUrl.searchParams))));
});

export const POST = conApi(async (req) => {
  const u = await requireUser(req, "gastos.gestionar");
  const input = crearGastoSchema.parse(await leerJson(req));
  return NextResponse.json({ expense: await crearGasto(u.id, input) }, { status: 201 });
});
