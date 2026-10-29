import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PrismaClient } from "@prisma/client";

const PATRON = /^super-mu-\d{4}-\d{2}-\d{2}\.db$/;
const pad = (n: number) => String(n).padStart(2, "0");

export const nombreRespaldo = (d: Date) => `super-mu-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.db`;

/** Deja solo los `conservar` respaldos más recientes (por la fecha del nombre). Ignora cualquier otro archivo. */
export function podarRespaldos(carpeta: string, conservar: number): string[] {
  if (!existsSync(carpeta)) return [];
  const archivos = readdirSync(carpeta).filter((a) => PATRON.test(a)).sort().reverse();
  const sobran = archivos.slice(conservar);
  for (const a of sobran) rmSync(join(carpeta, a), { force: true });
  return sobran;
}

/**
 * Copia consistente de la base SQLite (VACUUM INTO) en `carpeta`, una por día.
 * Si ya existe la de hoy no hace nada. Conserva los últimos `conservar` días.
 */
export async function crearRespaldo(
  db: PrismaClient,
  opciones: { carpeta: string; ahora?: Date; conservar?: number },
): Promise<{ creado: boolean; archivo?: string; borrados: string[] }> {
  const { carpeta, ahora = new Date(), conservar = 14 } = opciones;
  mkdirSync(carpeta, { recursive: true });
  const destino = join(carpeta, nombreRespaldo(ahora));
  if (existsSync(destino)) return { creado: false, archivo: destino, borrados: [] };

  const temporal = `${destino}.tmp`;
  rmSync(temporal, { force: true });
  await db.$executeRawUnsafe(`VACUUM INTO '${temporal.replace(/'/g, "''")}'`);
  renameSync(temporal, destino); // aparece completo o no aparece
  return { creado: true, archivo: destino, borrados: podarRespaldos(carpeta, conservar) };
}

/** Copia consistente de la base para descargarla: se crea en una carpeta temporal, se lee y se borra. */
export async function copiaParaDescargar(db: PrismaClient): Promise<Buffer> {
  const carpeta = mkdtempSync(join(tmpdir(), "super-mu-"));
  const archivo = join(carpeta, "copia.db");
  try {
    await db.$executeRawUnsafe(`VACUUM INTO '${archivo.replace(/'/g, "''")}'`);
    return readFileSync(archivo);
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}
