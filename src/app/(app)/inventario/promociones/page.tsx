import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { PromocionesVista } from "./PromocionesVista";

export const metadata = { title: "Promociones" };

export default async function PromocionesPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "productos.editar")) redirect(rutaInicio(user.role.nombre));
  return <PromocionesVista />;
}
