/**
 * Límite de intentos fallidos por origen (IP), en memoria del proceso. Complementa el bloqueo por cuenta:
 * evita que alguien pruebe contraseñas contra muchas cuentas, o bloquee a propósito la del administrador.
 */
const MAX_FALLOS = 20;
const VENTANA_MS = 15 * 60_000;

const fallos = new Map<string, { n: number; desde: number }>();

export const origenDe = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "desconocido";

export function excedido(origen: string, ahora = Date.now()) {
  const f = fallos.get(origen);
  if (!f) return false;
  if (ahora - f.desde > VENTANA_MS) {
    fallos.delete(origen);
    return false;
  }
  return f.n >= MAX_FALLOS;
}

export function registrarFallo(origen: string, ahora = Date.now()) {
  const f = fallos.get(origen);
  if (!f || ahora - f.desde > VENTANA_MS) fallos.set(origen, { n: 1, desde: ahora });
  else f.n++;
  if (fallos.size > 5000) for (const [k, v] of fallos) if (ahora - v.desde > VENTANA_MS) fallos.delete(k);
}

export const limpiarFallos = (origen: string) => void fallos.delete(origen);
