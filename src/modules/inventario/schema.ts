import { z } from "zod";
import { entero, idPositivo } from "@/lib/zod-utils";

/** Motivos que una persona puede registrar a mano, según sea entrada o salida. */
export const MOTIVOS_MANUALES = {
  ENTRADA: ["AJUSTE_POSITIVO"],
  SALIDA: ["AJUSTE_NEGATIVO", "DANADO", "PERDIDO", "CONSUMO_INTERNO", "DEVOLUCION_PROVEEDOR"],
} as const;

export const ETIQUETA_MOTIVO: Record<string, string> = {
  INVENTARIO_INICIAL: "Inventario inicial",
  COMPRA: "Compra",
  VENTA: "Venta",
  DEVOLUCION_CLIENTE: "Devolución de cliente",
  ANULACION_VENTA: "Anulación de venta",
  AJUSTE_POSITIVO: "Ajuste (+)",
  AJUSTE_NEGATIVO: "Ajuste (−)",
  DANADO: "Dañado",
  PERDIDO: "Perdido",
  CONSUMO_INTERNO: "Consumo interno",
  DEVOLUCION_PROVEEDOR: "Devolución a proveedor",
};

const observacion = z.string().trim().min(3, "Escribe una observación (mínimo 3 caracteres)").max(300, "La observación es muy larga");

export const ajusteManualSchema = z
  .object({
    productId: idPositivo("Elige un producto"),
    tipo: z.enum(["ENTRADA", "SALIDA"], { error: "Tipo inválido" }),
    motivo: z.enum(["AJUSTE_POSITIVO", "AJUSTE_NEGATIVO", "DANADO", "PERDIDO", "CONSUMO_INTERNO", "DEVOLUCION_PROVEEDOR"], {
      error: "Motivo inválido",
    }),
    cantidad: z.number({ error: "La cantidad debe ser un número" }).int("La cantidad debe ser un número entero").positive("La cantidad debe ser mayor que cero").max(2_000_000_000, "La cantidad es demasiado grande"),
    observacion,
  })
  .refine((d) => (MOTIVOS_MANUALES[d.tipo] as readonly string[]).includes(d.motivo), {
    message: "Ese motivo no corresponde a una entrada/salida de ese tipo",
    path: ["motivo"],
  });
export type AjusteManualInput = z.infer<typeof ajusteManualSchema>;

export const conteoFisicoSchema = z.object({
  productId: idPositivo("Elige un producto"),
  stockContado: entero("El stock contado"),
  observacion,
});
export type ConteoFisicoInput = z.infer<typeof conteoFisicoSchema>;

/** Hoja de conteo: varios productos contados de una vez (solo se envían los que cambian). */
export const conteoMasivoSchema = z.object({
  observacion,
  items: z
    .array(z.object({ productId: idPositivo("Elige un producto"), stockContado: entero("El stock contado") }))
    .min(1, "No hay diferencias que ajustar")
    .max(2000, "Demasiados productos en un solo conteo"),
});
export type ConteoMasivoInput = z.infer<typeof conteoMasivoSchema>;

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");

export const listarMovimientosSchema = z.object({
  productId: z.coerce.number().int().positive().max(2_000_000_000).optional(),
  tipo: z.enum(["ENTRADA", "SALIDA"]).optional(),
  motivo: z.string().trim().max(40).optional(),
  q: z.string().trim().max(100).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListarMovimientosInput = z.infer<typeof listarMovimientosSchema>;
