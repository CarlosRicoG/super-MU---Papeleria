import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { listarRoles } from "@/modules/usuarios/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "admin.usuarios");
  return NextResponse.json({ roles: await listarRoles() });
});
