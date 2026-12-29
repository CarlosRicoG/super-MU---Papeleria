import { z } from "zod";
import { METODOS_VENTA } from "@/lib/metodos";
import { MAX_INT, entero, idPositivo } from "@/lib/zod-utils";

const cantidad = (nombre: string) =>
  z.number({ invalid_type_error: `${nombre} debe ser un número`, required_error: `${nombre} es obligatoria` })
    .int(`${nombre} debe ser un número entero`)
    .positive(`${nombre} debe ser mayor que cero`)
    .max(MAX_INT, `${nombre} es demasiado grande`);

const metodo = z.enum(METODOS_VENTA, { errorMap: () => ({ message: "Método de pago inválido" }) });

export const crearVentaSchema = z.object({
  items: z
    .array(z.object({ productId: idPositivo("Producto inválido"), cantidad: cantidad("La cantidad") }))
    .min(1, "Agrega al menos un producto")
    .max(200, "Máximo 200 líneas por venta"),
  descuento: entero("El descuento").default(0),
  clave: z.string().trim().min(8).max(64).optional(),
  customerId: idPositivo("Cliente inválido").optional(),
  cotizacionId: idPositivo("Cotización inválida").optional(),
  pagos: z
    .array(z.object({ metodo, valor: cantidad("El pago") }))
    .min(1, "Indica cómo paga el cliente")
    .max(6, "Máximo 6 formas de pago"),
});
export type CrearVentaInput = z.infer<typeof crearVentaSchema>;

export const anularVentaSchema = z.object({
  motivo: z.string().trim().min(3, "Escribe el motivo de la anulación (mínimo 3 caracteres)").max(300, "El motivo es muy largo"),
});

export const devolucionSchema = z.object({
  items: z
    .array(z.object({ saleItemId: idPositivo("Línea inválida"), cantidad: cantidad("La cantidad") }))
    .min(1, "Elige qué se devuelve"),
  motivo: z.string().trim().min(3, "Escribe el motivo de la devolución (mínimo 3 caracteres)").max(300, "El motivo es muy largo"),
  reintegraStock: z.boolean().default(true),
});
export type DevolucionInput = z.infer<typeof devolucionSchema>;

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");

export const listarVentasSchema = z.object({
  estado: z.enum(["COMPLETADA", "ANULADA"]).optional(),
  metodo: z.enum(METODOS_VENTA).optional(),
  customerId: z.coerce.number().int().positive().max(MAX_INT).optional(),
  q: z.string().trim().regex(/^\d{1,9}$/, "Busca por número de venta").optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarVentasInput = z.infer<typeof listarVentasSchema>;
