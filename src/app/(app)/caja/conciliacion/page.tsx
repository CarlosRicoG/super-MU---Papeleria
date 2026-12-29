import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { ConciliacionVista } from "./ConciliacionVista";

export const metadata = { title: "Conciliación" };

export default async function ConciliacionPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "caja.operar")) redirect(rutaInicio(user.role.nombre));
  return <ConciliacionVista />;
}
