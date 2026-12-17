import { z } from "zod";

/** Mínimo 8 caracteres, con letras y números. */
export const passwordSegura = (nombre: string) =>
  z
    .string()
    .min(8, `${nombre} debe tener al menos 8 caracteres`)
    .max(72, "La contraseña es demasiado larga")
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), `${nombre} debe mezclar letras y números`);

export const loginSchema = z.object({
  email: z.string().trim().email("Escribe un correo válido"),
  password: z.string().min(1, "Escribe tu contraseña"),
});
export const cambiarPasswordSchema = z.object({
  actual: z.string().min(1, "Escribe tu contraseña actual"),
  nueva: passwordSegura("La nueva contraseña"),
});

export type LoginInput = z.infer<typeof loginSchema>;
