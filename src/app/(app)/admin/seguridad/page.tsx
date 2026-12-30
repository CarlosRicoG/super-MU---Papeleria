import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { controlDeVentas } from "@/modules/seguridad/control-ventas";
import { resumenSeguridad } from "@/modules/seguridad/service";
import { SeguridadVista } from "./SeguridadVista";

export const metadata = { title: "Seguridad" };

export default async function SeguridadPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "admin.usuarios")) redirect(rutaInicio(user.role.nombre));
  const [resumen, control] = await Promise.all([resumenSeguridad(), controlDeVentas()]);
  return <SeguridadVista resumen={JSON.parse(JSON.stringify(resumen))} control={JSON.parse(JSON.stringify(control))} />;
}
