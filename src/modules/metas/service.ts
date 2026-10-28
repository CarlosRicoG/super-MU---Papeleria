import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";

const pad = (n: number) => String(n).padStart(2, "0");
export const claveMes = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export async function guardarMeta(actorId: number, mes: string, ventas: number) {
  return db.$transaction(async (tx) => {
    const meta = await tx.meta.upsert({ where: { mes }, update: { ventas }, create: { mes, ventas } });
    await registrarAuditoria(tx, { userId: actorId, accion: "META_GUARDADA", entidad: "Meta", detalle: { mes, ventas } });
    return meta;
  });
}

const totalVentas = async (desde: Date, hasta: Date) =>
  (await db.sale.aggregate({ where: { estado: "COMPLETADA", fecha: { gte: desde, lte: hasta } }, _sum: { total: true } }))._sum.total ?? 0;

/**
 * Avance de la meta del mes de `ahora`: vendido (solo ventas COMPLETADAS), ritmo esperado a hoy, proyección a fin de mes,
 * lo que falta y cuánto habría que vender por día. Sin meta propone una (promedio de los 3 meses anteriores con ventas +5%).
 */
export async function progresoMeta(ahora: Date = new Date()) {
  const y = ahora.getFullYear();
  const m = ahora.getMonth();
  const mes = claveMes(ahora);
  const diasMes = new Date(y, m + 1, 0).getDate();
  const dia = ahora.getDate();

  const [fila, vendido] = await Promise.all([db.meta.findUnique({ where: { mes } }), totalVentas(new Date(y, m, 1), ahora)]);
  const meta = fila?.ventas ?? null;
  const diasRestantes = diasMes - dia;

  let sugerida: number | null = null;
  if (meta === null) {
    const previos = await Promise.all([1, 2, 3].map((i) => totalVentas(new Date(y, m - i, 1), new Date(y, m - i + 1, 0, 23, 59, 59, 999))));
    const conVentas = previos.filter((t) => t > 0);
    if (conVentas.length) sugerida = Math.round((conVentas.reduce((s, t) => s + t, 0) / conVentas.length) * 1.05 / 50_000) * 50_000;
  }

  const base = { mes, meta, vendido, sugerida, diasMes, dia, diasRestantes, proyeccion: Math.round((vendido / dia) * diasMes) };
  if (meta === null) return { ...base, porcentaje: null, esperadoAlDia: null, faltan: null, necesarioPorDia: null, estado: null };

  const faltan = Math.max(0, meta - vendido);
  const esperadoAlDia = Math.round((meta * dia) / diasMes);
  return {
    ...base,
    porcentaje: Math.round((vendido / meta) * 1000) / 10,
    esperadoAlDia,
    faltan,
    necesarioPorDia: faltan === 0 ? 0 : diasRestantes > 0 ? Math.ceil(faltan / diasRestantes) : faltan,
    estado: (vendido >= meta ? "CUMPLIDA" : vendido >= esperadoAlDia ? "ADELANTE" : "ATRASADA") as "CUMPLIDA" | "ADELANTE" | "ATRASADA",
  };
}

export type ProgresoMeta = Awaited<ReturnType<typeof progresoMeta>>;
