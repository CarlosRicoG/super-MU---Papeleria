import { z } from "zod";

export const TIPOS_REPORTE = ["ventas", "inventario", "compras", "rentabilidad", "gastos"] as const;
export type TipoReporte = (typeof TIPOS_REPORTE)[number];

export const AGRUPACIONES: Record<TipoReporte, readonly string[]> = {
  ventas: ["dia", "producto", "categoria", "metodo", "usuario"],
  inventario: ["stock", "movimientos", "rotacion"],
  compras: ["proveedor", "dia"],
  rentabilidad: ["dia", "mes"],
  gastos: ["categoria", "dia", "metodo"],
};

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");

export const parametrosReporteSchema = z.object({
  desde: fecha.optional(),
  hasta: fecha.optional(),
  agrupar: z.string().trim().max(20).optional(),
  format: z.enum(["json", "csv"]).default("json"),
  stock: z.enum(["DISPONIBLE", "BAJO", "AGOTADO"]).optional(),
  categoryId: z.coerce.number().int().positive().max(2_000_000_000).optional(),
  limite: z.coerce.number().int().min(1).max(100000).default(500),
});
export type ParametrosReporte = z.infer<typeof parametrosReporteSchema>;
