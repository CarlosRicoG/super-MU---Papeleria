import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { VentasVista } from "./VentasVista";

export const metadata = { title: "Ventas" };

export default async function VentasPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  const rol = user.role.nombre;
  if (!tienePermiso(rol, "ventas.ver_propias")) redirect(rutaInicio(rol));
  return <VentasVista puedeAnular={tienePermiso(rol, "ventas.anular")} />;
}
