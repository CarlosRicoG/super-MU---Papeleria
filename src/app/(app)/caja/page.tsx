import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { CajaVista } from "./CajaVista";

export const metadata = { title: "Caja" };

export default async function CajaPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "caja.operar")) redirect(rutaInicio(user.role.nombre));
  return <CajaVista puedeGastos={tienePermiso(user.role.nombre, "gastos.gestionar")} />;
}
