import { z } from "zod";

export const MAX_INT = 2_000_000_000;

export const entero = (nombre: string) =>
  z
    .number({ error: (i) => (i.input === undefined ? `${nombre} es obligatorio` : `${nombre} debe ser un número`) })
    .int(`${nombre} debe ser un número entero`)
    .min(0, `${nombre} no puede ser negativo`)
    .max(MAX_INT, `${nombre} es demasiado grande`);

export const idPositivo = (mensaje: string) =>
  z.number({ error: (i) => (i.input === undefined ? mensaje : mensaje) }).int(mensaje).positive(mensaje).max(MAX_INT, mensaje);

/** Vacío o solo espacios -> null; ausente -> undefined (no tocar). */
export const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .nullish()
    .transform((v) => (v === undefined ? undefined : v || null))
  .optional();

/** Fecha 'AAAA-MM-DD' -> inicio del día local. */
export function inicioDelDia(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/** Fecha 'AAAA-MM-DD' -> último instante del día local. */
export function finDelDia(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999);
}
