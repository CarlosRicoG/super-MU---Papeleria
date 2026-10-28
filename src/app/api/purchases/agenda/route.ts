import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { agendaPagos } from "@/modules/compras/agenda";

export const GET = conApi(async (req) => {
  await requireUser(req, "compras.gestionar");
  return NextResponse.json(await agendaPagos());
});
