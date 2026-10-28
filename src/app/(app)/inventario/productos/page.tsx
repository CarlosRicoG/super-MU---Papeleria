import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { listarCategorias } from "@/modules/categorias/service";
import { resumenProductos } from "@/modules/productos/service";
import { ProductosVista } from "./ProductosVista";

export const metadata = { title: "Productos" };

export default async function ProductosPage({
  searchParams,
}: {
  searchParams: Promise<{ stock?: string; orden?: string; dir?: string }>;
}) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  const rol = user.role.nombre;
  if (!tienePermiso(rol, "productos.ver")) redirect(rutaInicio(rol));

  const [categorias, resumen, inicial] = await Promise.all([listarCategorias(), resumenProductos(), searchParams]);
  return (
    <ProductosVista
      key={`${inicial.stock ?? ""}${inicial.orden ?? ""}${inicial.dir ?? ""}`}
      categorias={categorias}
      resumen={resumen}
      puedeEditar={tienePermiso(rol, "productos.editar")}
      inicial={inicial}
    />
  );
}
