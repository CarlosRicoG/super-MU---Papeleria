import { z } from "zod";
import { MAX_INT, idPositivo, textoOpcional } from "@/lib/zod-utils";

export const crearCotizacionSchema = z.object({
  cliente: z.string().trim().min(2, "Escribe para quién es la cotización").max(100, "El nombre es muy largo"),
  customerId: idPositivo("Cliente inválido").nullish(),
  validezDias: z.number().int("Los días deben ser un número entero").min(1, "Mínimo 1 día").max(180, "Máximo 180 días").default(15),
  notas: textoOpcional(300),
  items: z
    .array(z.object({
      productId: idPositivo("Producto inválido"),
      cantidad: z.number({ invalid_type_error: "La cantidad debe ser un número" }).int("La cantidad debe ser entera").positive("La cantidad debe ser mayor que cero").max(MAX_INT),
    }))
    .min(1, "Agrega al menos un producto")
    .max(200, "Máximo 200 líneas"),
});
export type CrearCotizacionInput = z.infer<typeof crearCotizacionSchema>;

export const listarCotizacionesSchema = z.object({
  estado: z.enum(["ABIERTA", "CONVERTIDA", "CANCELADA"]).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarCotizacionesInput = z.infer<typeof listarCotizacionesSchema>;

export const cambiarEstadoSchema = z.object({ estado: z.literal("CANCELADA") }).strict();
