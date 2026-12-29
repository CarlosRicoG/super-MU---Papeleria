import { z } from "zod";
import { textoOpcional } from "@/lib/zod-utils";

const telefono = z
  .string()
  .trim()
  .max(30, "El teléfono es demasiado largo")
  .regex(/^[0-9+()\-\s.]*$/, "El teléfono solo puede tener números, espacios y + - ( )")
  .nullish()
  .transform((v) => (v === undefined ? undefined : v || null))
  .optional();

const correo = z
  .string()
  .trim()
  .max(120, "El correo es demasiado largo")
  .refine((v) => v === "" || z.string().email().safeParse(v).success, "Escribe un correo válido")
  .nullish()
  .transform((v) => (v === undefined ? undefined : v || null))
  .optional();

const campos = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
  empresa: textoOpcional(120),
  nit: textoOpcional(30),
  telefono,
  whatsapp: telefono,
  correo,
  direccion: textoOpcional(200),
  contacto: textoOpcional(80),
  notas: textoOpcional(500),
});

export const crearProveedorSchema = campos;
export type CrearProveedorInput = z.infer<typeof crearProveedorSchema>;

export const actualizarProveedorSchema = campos
  .partial()
  .extend({ activo: z.boolean() })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, "No hay nada que actualizar");
export type ActualizarProveedorInput = z.infer<typeof actualizarProveedorSchema>;

export const listarProveedoresSchema = z.object({
  q: z.string().trim().max(100).optional(),
  estado: z.enum(["activo", "inactivo", "todos"]).default("activo"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarProveedoresInput = z.infer<typeof listarProveedoresSchema>;
