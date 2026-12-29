import { db } from "@/lib/db";
import { formatCOP } from "@/lib/money";
import { datosNegocio } from "@/lib/negocio";
import { avisos, type Aviso } from "./service";

export type DatosResumen = {
  nombre: string;
  fecha: Date;
  ventas: number;
  total: number;
  ganancia: number;
  gastos: number;
  pendientes: Pick<Aviso, "titulo" | "nivel">[];
};

const fechaLarga = (d: Date) => d.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });

/** Texto listo para pegar o enviar por WhatsApp. Puro: solo formatea. */
export function textoResumen(d: DatosResumen): string {
  const lineas = [
    `*${d.nombre}* · resumen del ${fechaLarga(d.fecha)}`,
    "",
    d.ventas === 0 ? "Hoy no hubo ventas." : `Ventas: ${formatCOP(d.total)} (${d.ventas} ${d.ventas === 1 ? "venta" : "ventas"})`,
    `Ganancia: ${formatCOP(d.ganancia)}`,
    `Gastos: ${formatCOP(d.gastos)}`,
    `Utilidad del día: ${formatCOP(d.ganancia - d.gastos)}`,
  ];
  const importantes = d.pendientes.filter((p) => p.nivel !== "info");
  if (importantes.length > 0) lineas.push("", "*Por atender:*", ...importantes.map((p) => `• ${p.titulo}`));
  const info = d.pendientes.filter((p) => p.nivel === "info");
  if (info.length > 0) lineas.push("", ...info.map((p) => `ℹ️ ${p.titulo}`));
  return lineas.join("\n");
}

/** Cifras de hoy más lo que requiere atención, para el resumen de cierre del día. */
export async function resumenDelDia(ahora = new Date()) {
  const ini = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const fin = new Date(ini.getTime() + 86_400_000 - 1);
  const [ventas, gastos, av] = await Promise.all([
    db.sale.aggregate({ where: { estado: "COMPLETADA", fecha: { gte: ini, lte: fin } }, _sum: { total: true, ganancia: true }, _count: true }),
    db.cashEntry.aggregate({ where: { esGasto: true, fecha: { gte: ini, lte: fin } }, _sum: { valor: true } }),
    avisos(ahora),
  ]);
  const datos: DatosResumen = {
    nombre: datosNegocio().nombre,
    fecha: ahora,
    ventas: ventas._count,
    total: ventas._sum.total ?? 0,
    ganancia: ventas._sum.ganancia ?? 0,
    gastos: gastos._sum.valor ?? 0,
    pendientes: av.items,
  };
  return { ...datos, texto: textoResumen(datos) };
}
