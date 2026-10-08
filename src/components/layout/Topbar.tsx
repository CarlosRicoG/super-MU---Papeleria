"use client";

import { useState } from "react";
import { LogOut, Menu } from "lucide-react";
import { Logo } from "@/components/marca/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ETIQUETA_ROL } from "@/lib/permisos";
import type { SeccionMenu } from "@/lib/menu";
import { NavContenido } from "./NavContenido";
import { ThemeToggle } from "./ThemeToggle";

export function Topbar({ nombre, rol, secciones }: { nombre: string; rol: string; secciones: SeccionMenu[] }) {
  const [abierto, setAbierto] = useState(false);
  const iniciales = nombre.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

  async function salir() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur lg:px-8">
      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menú">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 border-none bg-sidebar p-0 text-sidebar-foreground">
          <SheetHeader className="p-6 pb-0">
            <SheetTitle className="sr-only">Menú</SheetTitle>
            <Logo claro />
          </SheetHeader>
          <NavContenido secciones={secciones} onNavigate={() => setAbierto(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex-1" />
      <ThemeToggle />
      <div className="hidden text-right leading-tight sm:block">
        <p className="text-sm font-semibold">{nombre}</p>
        <p className="text-xs text-muted-foreground">{ETIQUETA_ROL[rol] ?? rol}</p>
      </div>
      <div className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {iniciales}
      </div>
      <Button variant="outline" size="sm" onClick={salir}>
        <LogOut /> Salir
      </Button>
    </header>
  );
}
