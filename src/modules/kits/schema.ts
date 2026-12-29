import { z } from "zod";
import { MAX_INT, entero, idPositivo, textoOpcional } from "@/lib/zod-utils";

export const crearKitSchema = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(120, "El nombre es muy largo"),
  categoryId: idPositivo("Elige la categoría"),
  precioVenta: entero("El precio de venta").refine((v) => v > 0, "El precio de venta debe ser mayor que cero"),
  sku: textoOpcional(40),
  barcode: textoOpcional(40),
  componentes: z
    .array(z.object({
      productId: idPositivo("Producto inválido"),
      cantidad: z.number({ invalid_type_error: "La cantidad debe ser un número" }).int("La cantidad debe ser entera").positive("La cantidad debe ser mayor que cero").max(MAX_INT),
    }))
    .min(1, "Agrega al menos un componente")
    .max(30, "Máximo 30 componentes"),
});
export type CrearKitInput = z.infer<typeof crearKitSchema>;
