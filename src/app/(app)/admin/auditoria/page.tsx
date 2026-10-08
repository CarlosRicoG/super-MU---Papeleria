import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { AuditoriaVista } from "./AuditoriaVista";

export default async function AuditoriaPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "admin.auditoria")) redirect(rutaInicio(user.role.nombre));
  return <AuditoriaVista />;
}
