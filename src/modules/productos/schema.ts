import { z } from "zod";

export const MAX_INT = 2_000_000_000;

const entero = (nombre: string) =>
  z
    .number({ invalid_type_error: `${nombre} debe ser un número`, required_error: `${nombre} es obligatorio` })
    .int(`${nombre} debe ser un número entero`)
    .min(0, `${nombre} no puede ser negativo`)
    .max(MAX_INT, `${nombre} es demasiado grande`);

const idPositivo = (mensaje: string) => z.number({ invalid_type_error: mensaje, required_error: mensaje }).int(mensaje).positive(mensaje).max(MAX_INT, mensaje);

/** Vacío o solo espacios -> null; ausente -> undefined (no tocar). */
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .nullish()
    .transform((v) => (v === undefined ? undefined : v || null));

const codigoOpcional = (mayusculas: boolean) =>
  z
    .string()
    .max(60, "El código es demasiado largo")
    .nullish()
    .transform((v) => {
      if (v === undefined) return undefined;
      const limpio = (v ?? "").trim();
      if (!limpio) return null;
      return mayusculas ? limpio.toUpperCase() : limpio;
    });

const campos = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(120, "El nombre es muy largo"),
  categoryId: idPositivo("Elige una categoría"),
  sku: codigoOpcional(true),
  barcode: codigoOpcional(false),
  marca: textoOpcional(60),
  descripcion: textoOpcional(500),
  imagenUrl: textoOpcional(300),
  tipo: z.enum(["VENTA", "INSUMO"], { errorMap: () => ({ message: "Tipo inválido" }) }),
  precioCompra: entero("El precio de compra"),
  precioVenta: entero("El precio de venta"),
  stockMinimo: entero("El stock mínimo"),
  unidad: z.string().trim().min(1, "Escribe la unidad").max(20, "La unidad es muy larga"),
  supplierId: idPositivo("Proveedor inválido").nullish(),
});

export const crearProductoSchema = campos
  .partial({ tipo: true, precioCompra: true, precioVenta: true, stockMinimo: true, unidad: true })
  .extend({ stockInicial: entero("El stock inicial").optional() });
export type CrearProductoInput = z.infer<typeof crearProductoSchema>;

export const actualizarProductoSchema = campos
  .partial()
  .extend({ activo: z.boolean() })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, "No hay nada que actualizar");
export type ActualizarProductoInput = z.infer<typeof actualizarProductoSchema>;

export const listarProductosSchema = z.object({
  q: z.string().trim().max(100).optional(),
  categoryId: z.coerce.number().int().positive().max(MAX_INT).optional(),
  tipo: z.enum(["VENTA", "INSUMO"]).optional(),
  estado: z.enum(["activo", "inactivo", "todos"]).default("activo"),
  stock: z.enum(["DISPONIBLE", "BAJO", "AGOTADO"]).optional(),
  orden: z.enum(["nombre", "stock", "precio", "compra"]).default("nombre"),
  dir: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarProductosInput = z.infer<typeof listarProductosSchema>;
