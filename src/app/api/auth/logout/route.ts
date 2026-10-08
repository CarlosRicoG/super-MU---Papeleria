import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { limpiarSesion } from "@/lib/cookie";

export const POST = conApi(async () => {
  const res = NextResponse.json({ ok: true });
  limpiarSesion(res);
  return res;
});
