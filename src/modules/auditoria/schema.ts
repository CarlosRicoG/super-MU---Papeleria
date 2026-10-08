import { z } from "zod";

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");

export const listarAuditoriaSchema = z.object({
  accion: z.string().trim().max(60).optional(),
  entidad: z.string().trim().max(40).optional(),
  userId: z.coerce.number().int().positive().max(2_000_000_000).optional(),
  q: z.string().trim().max(100).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});
export type ListarAuditoriaInput = z.infer<typeof listarAuditoriaSchema>;
