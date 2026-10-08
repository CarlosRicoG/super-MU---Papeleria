import type { NextResponse } from "next/server";
import { COOKIE_NAME, SESSION_HORAS } from "./token";

const base = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function aplicarSesion(res: NextResponse, token: string) {
  res.cookies.set({ name: COOKIE_NAME, value: token, maxAge: SESSION_HORAS * 3600, ...base });
}

export function limpiarSesion(res: NextResponse) {
  res.cookies.set({ name: COOKIE_NAME, value: "", maxAge: 0, ...base });
}
