import { z } from "zod";

const password = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "La contraseña es demasiado larga");

export const crearUsuarioSchema = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
  email: z.string().trim().email("Escribe un correo válido"),
  password,
  roleId: z.number().int().positive("Elige un rol"),
});
export type CrearUsuarioInput = z.infer<typeof crearUsuarioSchema>;

export const actualizarUsuarioSchema = z
  .object({
    nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
    roleId: z.number().int().positive("Elige un rol"),
    activo: z.boolean(),
    password,
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, "No hay nada que actualizar");
export type ActualizarUsuarioInput = z.infer<typeof actualizarUsuarioSchema>;
