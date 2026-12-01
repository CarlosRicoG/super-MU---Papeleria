import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, verificarToken } from "@/lib/token";

export async function middleware(req: NextRequest) {
  const sesion = await verificarToken(req.cookies.get(COOKIE_NAME)?.value);
  if (!sesion && req.nextUrl.pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|icon.svg|favicon.ico|robots.txt|llms.txt|sitemap.xml|manifest.webmanifest).*)"],
};
