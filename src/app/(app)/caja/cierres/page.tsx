import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { CierresVista } from "./CierresVista";

export const metadata = { title: "Cierres de caja" };

export default async function CierresPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "caja.operar")) redirect(rutaInicio(user.role.nombre));
  return <CierresVista />;
}
