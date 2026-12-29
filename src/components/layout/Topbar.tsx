"use client";

import { useEffect, useState } from "react";
import { LogOut, Menu, Search } from "lucide-react";
import { Logo } from "@/components/marca/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ETIQUETA_ROL } from "@/lib/permisos";
import type { SeccionMenu } from "@/lib/menu";
import { CambiarPasswordDialog } from "./CambiarPasswordDialog";
import { CampanaAvisos } from "./CampanaAvisos";
import { InstalarApp } from "./InstalarApp";
import { NavContenido } from "./NavContenido";
import { PaletaBusqueda } from "./PaletaBusqueda";
import { ThemeToggle } from "./ThemeToggle";

export function Topbar({ nombre, rol, secciones }: { nombre: string; rol: string; secciones: SeccionMenu[] }) {
  const [abierto, setAbierto] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [cambiandoPassword, setCambiandoPassword] = useState(false);

  useEffect(() => {
    const atajo = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBuscando((b) => !b);
      }
    };
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, []);
  const iniciales = nombre.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

  async function salir() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/70 px-4 shadow-[0_8px_24px_-18px_rgb(91_33_182/0.35)] backdrop-blur-xl backdrop-saturate-150 lg:px-8">
      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menú">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 border-none bg-brand-sidebar p-0 text-sidebar-foreground">
          <SheetHeader className="p-6 pb-0">
            <SheetTitle className="sr-only">Menú</SheetTitle>
            <Logo claro />
          </SheetHeader>
          <NavContenido secciones={secciones} onNavigate={() => setAbierto(false)} />
        </SheetContent>
      </Sheet>

      <button
        type="button"
        onClick={() => setBuscando(true)}
        className="hidden h-10 min-w-0 max-w-md flex-1 items-center gap-2 rounded-xl border bg-card/80 px-3 text-sm text-muted-foreground shadow-xs transition-all hover:border-primary/50 hover:bg-card hover:shadow-soft sm:flex"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Buscar productos, ventas, proveedores…</span>
        <kbd className="tecla">Ctrl K</kbd>
      </button>
      <div className="flex-1" />
      <Button variant="ghost" size="icon" className="sm:hidden" aria-label="Buscar" onClick={() => setBuscando(true)}><Search /></Button>
      <InstalarApp />
      <CampanaAvisos />
      <ThemeToggle />
      <button type="button" onClick={() => setCambiandoPassword(true)} title="Cambiar mi contraseña" aria-label="Cambiar mi contraseña" className="flex items-center gap-3 rounded-xl text-left transition-opacity hover:opacity-80">
        <span className="hidden text-right leading-tight sm:block">
          <span className="block text-sm font-semibold">{nombre}</span>
          <span className="block text-xs text-muted-foreground">{ETIQUETA_ROL[rol] ?? rol}</span>
        </span>
        <span className="grid size-10 place-items-center rounded-full bg-brand text-sm font-bold text-primary-foreground ring-2 ring-accent ring-offset-2 ring-offset-background shadow-glow">
          {iniciales}
        </span>
      </button>
      <CambiarPasswordDialog abierto={cambiandoPassword} onCambiar={setCambiandoPassword} />
      <Button variant="outline" size="sm" onClick={salir}>
        <LogOut /> Salir
      </Button>
      <PaletaBusqueda secciones={secciones} abierta={buscando} onCambiar={setBuscando} />
    </header>
  );
}
