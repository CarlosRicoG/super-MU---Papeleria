import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { resumenClientes } from "@/modules/clientes/service";
import { ClientesVista } from "./ClientesVista";

export const metadata = { title: "Clientes y fiados" };

export default async function ClientesPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "clientes.gestionar")) redirect(rutaInicio(user.role.nombre));
  return <ClientesVista resumen={await resumenClientes()} />;
}
