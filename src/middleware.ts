import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, verificarToken } from "@/lib/token";

/** Lo único que se ve sin sesión: el login y las guías públicas de papelería. */
const rutaPublica = (ruta: string) => ruta === "/login" || ruta === "/offline" || ruta === "/guias" || ruta.startsWith("/guias/");

export async function middleware(req: NextRequest) {
  const sesion = await verificarToken(req.cookies.get(COOKIE_NAME)?.value);
  if (!sesion && !rutaPublica(req.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|icon.svg|favicon.ico|robots.txt|llms.txt|sitemap.xml|manifest.webmanifest|sw.js|icons).*)"],
};
