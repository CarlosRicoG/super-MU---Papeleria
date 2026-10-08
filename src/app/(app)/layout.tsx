import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { menuPara } from "@/lib/menu";
import { respaldoDiarioEnSegundoPlano } from "@/lib/respaldo-auto";
import { getUsuarioActual } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  respaldoDiarioEnSegundoPlano(); // una copia de la base por día, sin bloquear la página

  return (
    <AppShell nombre={user.nombre} rol={user.role.nombre} secciones={menuPara(user.role.nombre)}>
      {children}
    </AppShell>
  );
}
