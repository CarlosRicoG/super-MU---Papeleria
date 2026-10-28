import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { PuntoDeVenta } from "./PuntoDeVenta";

export const metadata = { title: "Nueva venta" };

export default async function NuevaVentaPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "ventas.crear")) redirect(rutaInicio(user.role.nombre));
  return <PuntoDeVenta />;
}
