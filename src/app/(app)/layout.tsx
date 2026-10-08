import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { menuPara } from "@/lib/menu";
import { getUsuarioActual } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  const secciones = menuPara(user.role.nombre);

  return (
    <div className="min-h-screen">
      <Sidebar secciones={secciones} />
      <div className="lg:pl-64">
        <Topbar nombre={user.nombre} rol={user.role.nombre} secciones={secciones} />
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
