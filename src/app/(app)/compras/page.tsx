import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { resumenProveedores } from "@/modules/proveedores/service";
import { ComprasVista } from "./ComprasVista";

export const metadata = { title: "Compras" };

export default async function ComprasPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "compras.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <ComprasVista deuda={await resumenProveedores()} />;
}
