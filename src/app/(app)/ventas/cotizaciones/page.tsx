import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { CotizacionesVista } from "./CotizacionesVista";

export const metadata = { title: "Cotizaciones" };

export default async function CotizacionesPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "ventas.crear")) redirect(rutaInicio(user.role.nombre));
  return <CotizacionesVista />;
}
