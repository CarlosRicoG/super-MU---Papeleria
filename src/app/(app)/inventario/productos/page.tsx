import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { listarCategorias } from "@/modules/categorias/service";
import { resumenProductos } from "@/modules/productos/service";
import { ProductosVista } from "./ProductosVista";

export default async function ProductosPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  const rol = user.role.nombre;
  if (!tienePermiso(rol, "productos.ver")) redirect(rutaInicio(rol));

  const [categorias, resumen] = await Promise.all([listarCategorias(), resumenProductos()]);
  return <ProductosVista categorias={categorias} resumen={resumen} puedeEditar={tienePermiso(rol, "productos.editar")} />;
}
