import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { aplicarSesion } from "@/lib/cookie";
import { loginSchema } from "@/modules/auth/schema";
import { iniciarSesion } from "@/modules/auth/service";

export const POST = conApi(async (req) => {
  const { email, password } = loginSchema.parse(await leerJson(req));
  const { token, user } = await iniciarSesion(email, password);
  const res = NextResponse.json({ user });
  aplicarSesion(res, token);
  return res;
});
