import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { alertasReposicion } from "@/modules/inventario/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "inventario.gestionar");
  return NextResponse.json(await alertasReposicion());
});
