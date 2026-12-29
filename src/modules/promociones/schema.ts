import { z } from "zod";
import { TIPOS_PROMO } from "@/lib/promos";
import { MAX_INT, entero, idPositivo } from "@/lib/zod-utils";

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)").nullish();

const base = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
  tipo: z.enum(TIPOS_PROMO, { errorMap: () => ({ message: "Tipo de promoción inválido" }) }),
  productId: idPositivo("Producto inválido").nullish(),
  categoryId: idPositivo("Categoría inválida").nullish(),
  cantidadMin: entero("La cantidad mínima").refine((v) => v >= 1 && v <= 1000, "La cantidad mínima debe estar entre 1 y 1000"),
  valor: entero("El valor").max(MAX_INT),
  desde: fecha,
  hasta: fecha,
});

function validar(d: z.infer<typeof base>, ctx: z.RefinementCtx) {
  if ((d.productId ? 1 : 0) + (d.categoryId ? 1 : 0) !== 1) ctx.addIssue({ code: "custom", message: "Elige un producto o una categoría (solo uno)" });
  if (d.tipo === "PORCENTAJE" && (d.valor < 1 || d.valor > 100)) ctx.addIssue({ code: "custom", path: ["valor"], message: "El porcentaje debe estar entre 1 y 100" });
  if (d.tipo === "LLEVE_PAGUE") {
    if (d.cantidadMin < 2) ctx.addIssue({ code: "custom", path: ["cantidadMin"], message: "Para lleve/pague, lleva mínimo 2" });
    if (d.valor < 1 || d.valor >= d.cantidadMin) ctx.addIssue({ code: "custom", path: ["valor"], message: "Lo que paga debe ser menor a lo que lleva (y al menos 1)" });
  }
  if (d.tipo === "PRECIO_MAYOR" && d.valor < 1) ctx.addIssue({ code: "custom", path: ["valor"], message: "El precio por mayor debe ser mayor que cero" });
  if (d.desde && d.hasta && d.desde > d.hasta) ctx.addIssue({ code: "custom", path: ["hasta"], message: "La fecha final es anterior a la inicial" });
}

export const crearPromoSchema = base.superRefine(validar);
export type CrearPromoInput = z.infer<typeof crearPromoSchema>;

export const actualizarPromoSchema = z.object({ activo: z.boolean() }).strict();
