import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { GastosVista } from "./GastosVista";

export const metadata = { title: "Gastos" };

export default async function GastosPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "gastos.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <GastosVista />;
}
