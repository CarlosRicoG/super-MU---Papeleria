import { z } from "zod";

const nombre = z.string().trim().min(2, "El nombre es muy corto").max(60, "El nombre es muy largo");

export const crearCategoriaSchema = z.object({ nombre });
export type CrearCategoriaInput = z.infer<typeof crearCategoriaSchema>;

export const actualizarCategoriaSchema = z
  .object({ nombre, activo: z.boolean() })
  .partial()
  .refine((o) => Object.keys(o).length > 0, "No hay nada que actualizar");
export type ActualizarCategoriaInput = z.infer<typeof actualizarCategoriaSchema>;
