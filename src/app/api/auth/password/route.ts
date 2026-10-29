import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { cambiarPasswordSchema } from "@/modules/auth/schema";
import { cambiarPassword } from "@/modules/auth/service";

export const POST = conApi(async (req) => {
  const u = await requireUser(req);
  const { actual, nueva } = cambiarPasswordSchema.parse(await leerJson(req));
  await cambiarPassword(u.id, actual, nueva);
  return NextResponse.json({ ok: true });
});
