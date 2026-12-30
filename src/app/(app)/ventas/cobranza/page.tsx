import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { cobranza } from "@/modules/clientes/cobranza";
import { CobranzaVista } from "./CobranzaVista";

export const metadata = { title: "Cobranza" };

export default async function CobranzaPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "clientes.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <CobranzaVista datos={await cobranza()} />;
}
