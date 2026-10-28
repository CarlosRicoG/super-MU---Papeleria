import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { listarRoles, listarUsuarios } from "@/modules/usuarios/service";
import { UsuariosTabla } from "./UsuariosTabla";

export const metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "admin.usuarios")) redirect(rutaInicio(user.role.nombre));

  const [usuarios, roles] = await Promise.all([listarUsuarios(), listarRoles()]);
  return <UsuariosTabla usuarios={usuarios} roles={roles} />;
}
