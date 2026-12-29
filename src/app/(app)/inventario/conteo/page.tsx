import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { productosParaConteo } from "@/modules/inventario/service";
import { ConteoVista } from "./ConteoVista";

export const metadata = { title: "Conteo físico" };

export default async function ConteoPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "inventario.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <ConteoVista productos={await productosParaConteo()} />;
}
