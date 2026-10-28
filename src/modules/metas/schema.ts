import { z } from "zod";
import { MAX_INT } from "@/lib/zod-utils";

export const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mes inválido (AAAA-MM)");

export const guardarMetaSchema = z.object({
  mes: mesSchema.optional(),
  ventas: z
    .number({ invalid_type_error: "La meta debe ser un número", required_error: "La meta es obligatoria" })
    .int("La meta debe ser un número entero")
    .positive("La meta debe ser mayor que cero")
    .max(MAX_INT, "La meta es demasiado grande"),
});
