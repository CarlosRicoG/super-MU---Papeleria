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

export function conApi<A extends unknown[]>(handler: (req: NextRequest, ...args: A) => Promise<Response>) {
  return async (req: NextRequest, ...args: A): Promise<Response> => {
    try {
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
