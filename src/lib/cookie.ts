import type { NextResponse } from "next/server";
import { COOKIE_NAME, SESSION_HORAS } from "./token";

// Secure solo si COOKIE_SECURE=true (sitio servido por https). Por http en la red local la cookie Secure se descarta.
const opciones = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
});

export function aplicarSesion(res: NextResponse, token: string) {
  res.cookies.set({ name: COOKIE_NAME, value: token, maxAge: SESSION_HORAS * 3600, ...opciones() });
}

export function limpiarSesion(res: NextResponse) {
  res.cookies.set({ name: COOKIE_NAME, value: "", maxAge: 0, ...opciones() });
}
