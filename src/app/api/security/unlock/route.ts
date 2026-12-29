import { NextResponse } from "next/server";
import { z } from "zod";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { desbloquearCuenta } from "@/modules/seguridad/service";

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "admin.usuarios");
  const { userId } = z.object({ userId: z.number().int().positive() }).parse(await leerJson(req));
  await desbloquearCuenta(actor.id, userId);
  return NextResponse.json({ ok: true });
});
