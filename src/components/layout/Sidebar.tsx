"use client";

import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { Logo, LogoMark } from "@/components/marca/Logo";
import type { SeccionMenu } from "@/lib/menu";
import { cn } from "@/lib/utils";
import { NavContenido } from "./NavContenido";

export function Sidebar({
  secciones, compacto, onAlternar,
}: {
  secciones: SeccionMenu[];
  compacto: boolean;
  onAlternar: () => void;
}) {
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex",
        compacto ? "w-[4.75rem]" : "w-64",
      )}
    >
      <div className={cn("flex h-16 shrink-0 items-center", compacto ? "justify-center" : "px-6")}>
        {compacto ? <LogoMark className="size-10" /> : <Logo claro />}
      </div>
      <div className="flex-1 overflow-y-auto">
        <NavContenido secciones={secciones} compacto={compacto} />
      </div>
      <button
        type="button"
        onClick={onAlternar}
        aria-label={compacto ? "Expandir menú" : "Contraer menú"}
        className={cn(
          "m-3 flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-white",
          compacto && "justify-center",
        )}
      >
        {compacto ? <ChevronsRight className="size-5" /> : <><ChevronsLeft className="size-5" /> Contraer menú</>}
      </button>
    </aside>
  );
}
