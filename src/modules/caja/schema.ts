import { z } from "zod";
import { METODOS_PAGO } from "@/lib/metodos";
import { MAX_INT, entero, textoOpcional } from "@/lib/zod-utils";

export const CATEGORIAS_GASTO = [
  "Arriendo", "Servicios", "Nómina", "Honorarios", "Transporte", "Aseo y cafetería", "Domicilios",
  "Mantenimiento", "Papelería interna", "Empaques", "Impuestos", "Otros",
] as const;

const valorPositivo = (nombre: string) =>
  z.number({ invalid_type_error: `${nombre} debe ser un número`, required_error: `${nombre} es obligatorio` })
    .int(`${nombre} debe ser un número entero`)
    .positive(`${nombre} debe ser mayor que cero`)
    .max(MAX_INT, `${nombre} es demasiado grande`);

const concepto = z.string().trim().min(3, "Escribe un concepto (mínimo 3 caracteres)").max(120, "El concepto es muy largo");
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");

export const abrirCajaSchema = z.object({ montoInicial: entero("El monto inicial") });
export const cerrarCajaSchema = z.object({ efectivoContado: entero("El efectivo contado") });
export const movimientoCajaSchema = z.object({
  tipo: z.enum(["INGRESO", "EGRESO", "RETIRO"], { errorMap: () => ({ message: "Tipo de movimiento inválido" }) }),
  valor: valorPositivo("El valor"),
  concepto,
});

export const crearGastoSchema = z.object({
  categoria: z.enum(CATEGORIAS_GASTO, { errorMap: () => ({ message: "Categoría de gasto inválida" }) }),
  concepto,
  valor: valorPositivo("El valor"),
  metodoPago: z.enum(METODOS_PAGO, { errorMap: () => ({ message: "Método de pago inválido" }) }),
  fecha: fecha.optional(),
  comprobanteUrl: textoOpcional(300),
});
export type CrearGastoInput = z.infer<typeof crearGastoSchema>;

export const listarGastosSchema = z.object({
  categoria: z.enum(CATEGORIAS_GASTO).optional(),
  q: z.string().trim().max(100).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarGastosInput = z.infer<typeof listarGastosSchema>;

export const listarSesionesSchema = z.object({
  estado: z.enum(["ABIERTA", "CERRADA"]).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListarSesionesInput = z.infer<typeof listarSesionesSchema>;
