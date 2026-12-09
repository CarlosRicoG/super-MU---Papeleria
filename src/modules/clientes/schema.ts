import { z } from "zod";
import { METODOS_PAGO } from "@/lib/metodos";
import { MAX_INT, entero, textoOpcional } from "@/lib/zod-utils";

const telefono = z
  .string()
  .trim()
  .max(30, "El teléfono es demasiado largo")
  .regex(/^[0-9+()\-\s.]*$/, "El teléfono solo puede tener números, espacios y + - ( )")
  .nullish()
  .transform((v) => (v === undefined ? undefined : v || null));

const limite = z
  .number({ invalid_type_error: "El cupo debe ser un número" })
  .int("El cupo debe ser un número entero")
  .min(0, "El cupo no puede ser negativo")
  .max(MAX_INT, "El cupo es demasiado grande")
  .nullish();

const campos = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
  documento: textoOpcional(30),
  telefono,
  notas: textoOpcional(300),
  limiteCredito: limite,
});

export const crearClienteSchema = campos;
export type CrearClienteInput = z.infer<typeof crearClienteSchema>;

export const actualizarClienteSchema = campos
  .partial()
  .extend({ activo: z.boolean() })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, "No hay nada que actualizar");
export type ActualizarClienteInput = z.infer<typeof actualizarClienteSchema>;

export const listarClientesSchema = z.object({
  q: z.string().trim().max(100).optional(),
  estado: z.enum(["activo", "inactivo", "todos"]).default("activo"),
  conDeuda: z.enum(["1", "0"]).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarClientesInput = z.infer<typeof listarClientesSchema>;

export const abonoSchema = z.object({
  valor: entero("El abono").refine((v) => v > 0, "El abono debe ser mayor que cero"),
  metodo: z.enum(METODOS_PAGO, { errorMap: () => ({ message: "Método de pago inválido" }) }),
  nota: textoOpcional(200),
});
export type AbonoInput = z.infer<typeof abonoSchema>;
