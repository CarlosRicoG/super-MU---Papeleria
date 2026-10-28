import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { AgendaVista } from "./AgendaVista";

export default async function AgendaPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "compras.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <AgendaVista />;
}
