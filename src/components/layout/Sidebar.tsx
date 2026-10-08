import { Logo } from "@/components/marca/Logo";
import type { SeccionMenu } from "@/lib/menu";
import { NavContenido } from "./NavContenido";

export function Sidebar({ secciones }: { secciones: SeccionMenu[] }) {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col overflow-y-auto bg-sidebar text-sidebar-foreground lg:flex">
      <div className="px-6 pb-2 pt-6">
        <Logo claro />
      </div>
      <NavContenido secciones={secciones} />
    </aside>
  );
}
