import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { listarAuditoriaSchema } from "@/modules/auditoria/schema";
import { listarAuditoria } from "@/modules/auditoria/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "admin.auditoria");
  return NextResponse.json(await listarAuditoria(listarAuditoriaSchema.parse(Object.fromEntries(req.nextUrl.searchParams))));
});
