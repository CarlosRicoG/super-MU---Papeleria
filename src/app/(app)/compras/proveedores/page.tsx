import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { resumenProveedores } from "@/modules/proveedores/service";
import { ProveedoresVista } from "./ProveedoresVista";

export const metadata = { title: "Proveedores" };

export default async function ProveedoresPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "proveedores.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <ProveedoresVista resumen={await resumenProveedores()} />;
}
