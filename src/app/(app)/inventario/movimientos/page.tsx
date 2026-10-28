import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { MovimientosVista } from "./MovimientosVista";

export const metadata = { title: "Movimientos" };

export default async function MovimientosPage({ searchParams }: { searchParams: Promise<{ productId?: string }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "inventario.gestionar")) redirect(rutaInicio(user.role.nombre));

  const { productId } = await searchParams;
  const id = Number(productId);
  const producto =
    Number.isInteger(id) && id > 0 && id <= 2_000_000_000
      ? await db.product.findUnique({ where: { id }, select: { id: true, nombre: true } })
      : null;

  return <MovimientosVista key={producto?.id ?? "todos"} productoInicial={producto} />;
}
