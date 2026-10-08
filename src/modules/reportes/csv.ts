export type Columna = { clave: string; etiqueta: string; tipo: "texto" | "numero" | "moneda" | "porcentaje" };
export type Fila = Record<string, string | number | null>;
export type Reporte = {
  titulo: string;
  agrupar: string;
  periodo: { desde: string; hasta: string };
  columnas: Columna[];
  filas: Fila[];
  totales: Fila | null;
  totalFilas: number;
};

const celda = (v: string | number | null | undefined) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * CSV para Excel en español: BOM (acentos), `;` como separador y números crudos (sin "$" ni puntos)
 * para poder sumarlos. Termina con la fila de totales si existe.
 */
export function aCsv(r: Pick<Reporte, "columnas" | "filas" | "totales">): string {
  const lineas = [r.columnas.map((c) => celda(c.etiqueta)).join(";")];
  for (const f of r.filas) lineas.push(r.columnas.map((c) => celda(f[c.clave])).join(";"));
  if (r.totales) lineas.push(r.columnas.map((c) => celda(r.totales![c.clave])).join(";"));
  return "﻿" + lineas.join("\r\n") + "\r\n";
}
