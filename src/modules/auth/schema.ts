import { z } from "zod";

const COMUNES = new Set([
  "password1", "password123", "contrasena1", "contrasena123", "qwerty123", "qwerty12345", "abc12345", "abcd1234", "admin123", "admin1234",
  "123456789a", "a123456789", "12345678a", "papeleria1", "papeleria123", "colombia123", "bienvenido1", "iloveyou1", "welcome123", "letmein123",
]);

/** Mínimo 8 caracteres, con letras y números, y que no sea una de las contraseñas más repetidas. */
export const passwordSegura = (nombre: string) =>
  z
    .string()
    .min(8, `${nombre} debe tener al menos 8 caracteres`)
    .max(72, "La contraseña es demasiado larga")
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), `${nombre} debe mezclar letras y números`)
    .refine((v) => !COMUNES.has(v.toLowerCase()) && new Set(v).size > 3, `${nombre} es demasiado común: elige otra`);

export const loginSchema = z.object({
  email: z.string().trim().email("Escribe un correo válido"),
  password: z.string().min(1, "Escribe tu contraseña"),
});
export const cambiarPasswordSchema = z.object({
  actual: z.string().min(1, "Escribe tu contraseña actual"),
  nueva: passwordSegura("La nueva contraseña"),
});

export type LoginInput = z.infer<typeof loginSchema>;
