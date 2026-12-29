import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { KitsVista } from "./KitsVista";

export const metadata = { title: "Kits y packs" };

export default async function KitsPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "productos.editar")) redirect(rutaInicio(user.role.nombre));
  return <KitsVista />;
}
