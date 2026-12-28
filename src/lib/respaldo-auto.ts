import { join } from "node:path";
import { db } from "./db";
import { crearRespaldo, nombreRespaldo } from "./respaldo";

let ultimoDiaIntentado = "";

/**
 * Next no trae un programador de tareas: se aprovecha la actividad de la app para hacer el respaldo
 * del día la primera vez que alguien entra (una vez por día y por proceso). Nunca bloquea ni rompe la página.
 */
export function respaldoDiarioEnSegundoPlano() {
  if (process.env.NODE_ENV === "test") return;
  const hoy = nombreRespaldo(new Date());
  if (ultimoDiaIntentado === hoy) return;
  ultimoDiaIntentado = hoy;
  crearRespaldo(db, { carpeta: join(process.cwd(), "backups"), carpetaExtra: process.env.RESPALDO_CARPETA_EXTRA?.trim() || undefined }).catch((e) => console.error("No se pudo crear el respaldo diario:", e));
}
