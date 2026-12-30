import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { MargenesVista } from "./MargenesVista";

export const metadata = { title: "Márgenes y precios" };

export default async function MargenesPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "productos.editar")) redirect(rutaInicio(user.role.nombre));
  return <MargenesVista />;
}
