import { z } from "zod";
import { METODOS_PAGO } from "@/lib/metodos";
import { MAX_INT, entero, idPositivo, textoOpcional } from "@/lib/zod-utils";

const metodo = z.enum(METODOS_PAGO, { errorMap: () => ({ message: "Método de pago inválido" }) });
const valorPositivo = (nombre: string) =>
  z.number({ invalid_type_error: `${nombre} debe ser un número`, required_error: `${nombre} es obligatorio` })
    .int(`${nombre} debe ser un número entero`)
    .positive(`${nombre} debe ser mayor que cero`)
    .max(MAX_INT, `${nombre} es demasiado grande`);

export const crearCompraSchema = z.object({
  supplierId: idPositivo("Elige un proveedor"),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)").optional(),
  nroFactura: textoOpcional(40),
  vencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Vencimiento inválido (AAAA-MM-DD)").optional(),
  notas: textoOpcional(500),
  items: z
    .array(
      z.object({
        productId: idPositivo("Producto inválido"),
        cantidad: valorPositivo("La cantidad"),
        precioUnitario: entero("El precio unitario"),
      }),
    )
    .min(1, "Agrega al menos un producto")
    .max(300, "Máximo 300 productos por compra"),
  pago: z.object({ valor: valorPositivo("El pago"), metodo }).optional(),
});
export type CrearCompraInput = z.infer<typeof crearCompraSchema>;

export const abonoSchema = z.object({ valor: valorPositivo("El abono"), metodo });
export type AbonoInput = z.infer<typeof abonoSchema>;

export const anularCompraSchema = z.object({
  motivo: z.string().trim().min(3, "Escribe el motivo de la anulación (mínimo 3 caracteres)").max(300, "El motivo es muy largo"),
});

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");

export const listarComprasSchema = z.object({
  supplierId: z.coerce.number().int().positive().max(MAX_INT).optional(),
  estado: z.enum(["CONFIRMADA", "ANULADA"]).optional(),
  estadoPago: z.enum(["PAGADA", "PARCIAL", "PENDIENTE"]).optional(),
  q: z.string().trim().max(100).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarComprasInput = z.infer<typeof listarComprasSchema>;
