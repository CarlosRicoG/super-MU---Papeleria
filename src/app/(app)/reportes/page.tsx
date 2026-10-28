import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { ReportesVista } from "./ReportesVista";

export const metadata = { title: "Reportes" };

export default async function ReportesPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "reportes.ver")) redirect(rutaInicio(user.role.nombre));
  const categorias = await db.category.findMany({ select: { id: true, nombre: true }, orderBy: { nombre: "asc" } });
  return <ReportesVista categorias={categorias} />;
}
