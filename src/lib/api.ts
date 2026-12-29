import { NextResponse, type NextRequest } from "next/server";
import { ZodError, z } from "zod";

// Los mensajes de validación que no escribimos a mano (campo faltante, tipo equivocado…) salen en español.
z.config(z.locales.es());

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Defensa extra contra CSRF (además de SameSite=Lax): una petición que cambia datos y trae un `Origin`
 * de otro sitio se rechaza. Sin `Origin` (herramientas, pruebas) se deja pasar: no la manda un navegador cruzado.
 */
export function verificarOrigen(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origen = req.headers.get("origin");
  if (!origen) return;
  const propio = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let host = "";
  try {
    host = new URL(origen).host;
  } catch {
    /* origen ilegible: se rechaza abajo */
  }
  if (!propio || host !== propio.split(",")[0].trim()) throw new ApiError(403, "Origen no permitido");
}

export function conApi<A extends unknown[]>(handler: (req: NextRequest, ...args: A) => Promise<Response>) {
  return async (req: NextRequest, ...args: A): Promise<Response> => {
    try {
      verificarOrigen(req);
      return await handler(req, ...args);
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        return NextResponse.json(
          { error: e.issues[0]?.message ?? "Datos inválidos", campos: e.flatten().fieldErrors },
          { status: 400 },
        );
      }
      console.error(e);
      return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
  };
}

export async function leerJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Cuerpo JSON inválido");
  }
}
