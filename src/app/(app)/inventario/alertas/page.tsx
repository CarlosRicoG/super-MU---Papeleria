import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { alertasReposicion } from "@/modules/inventario/service";
import { AlertasVista } from "./AlertasVista";

export const metadata = { title: "Alertas de stock" };

export default async function AlertasPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "inventario.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <AlertasVista datos={await alertasReposicion()} />;
}
