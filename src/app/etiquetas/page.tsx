import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { EtiquetasVista } from "./EtiquetasVista";

export const metadata = { title: "Etiquetas con código de barras" };

export default async function EtiquetasPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "productos.ver")) redirect(rutaInicio(user.role.nombre));
  return <EtiquetasVista />;
}
