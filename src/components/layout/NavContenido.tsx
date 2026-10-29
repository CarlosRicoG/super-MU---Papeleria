"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Boxes, ChevronDown, LayoutDashboard, ShieldCheck, ShoppingCart, Truck, Wallet, type LucideIcon,
} from "lucide-react";
import type { IconoMenu, SeccionMenu } from "@/lib/menu";
import { cn } from "@/lib/utils";

const ICONOS: Record<IconoMenu, LucideIcon> = {
  dashboard: LayoutDashboard,
  ventas: ShoppingCart,
  inventario: Boxes,
  compras: Truck,
  caja: Wallet,
  reportes: BarChart3,
  admin: ShieldCheck,
};

const CLAVE = "mu_nav_abiertas";

export function NavContenido({
  secciones, onNavigate, compacto = false,
}: {
  secciones: SeccionMenu[];
  onNavigate?: () => void;
  compacto?: boolean;
}) {
  const pathname = usePathname();
  const [abiertas, setAbiertas] = useState<string[]>([]);

  const hrefs = secciones.flatMap((s) => s.items.map((i) => i.href));
  const activo = hrefs
    .filter((h) => pathname === h || pathname.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length)[0];
  const seccionActiva = secciones.find((s) => s.items.some((i) => i.href === activo))?.id;

  // Restaura lo que la persona dejó abierto (solo comodidad: si falla el almacenamiento, no pasa nada).
  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
      if (Array.isArray(guardado)) setAbiertas(guardado.filter((x) => typeof x === "string"));
    } catch {}
  }, []);

  // Al navegar, la sección de la página actual siempre queda abierta.
  useEffect(() => {
    if (seccionActiva) setAbiertas((a) => (a.includes(seccionActiva) ? a : [...a, seccionActiva]));
  }, [seccionActiva]);

  function alternar(id: string) {
    setAbiertas((a) => {
      const nuevo = a.includes(id) ? a.filter((x) => x !== id) : [...a, id];
      try {
        localStorage.setItem(CLAVE, JSON.stringify(nuevo));
      } catch {}
      return nuevo;
    });
  }

  const claseLink = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200",
      activo === href
        ? "bg-brand-accent font-bold text-accent-foreground shadow-[0_8px_20px_-8px_rgb(250_204_21/0.7)]"
        : "text-sidebar-foreground/80 hover:translate-x-1 hover:bg-white/10 hover:text-white",
    );

  if (compacto) {
    return (
      <nav className="flex flex-col items-center gap-2 px-2 py-4">
        {secciones.map((s) => {
          const Icono = ICONOS[s.icono];
          const href = s.items[0].href;
          const enSeccion = s.id === seccionActiva;
          return (
            <Link
              key={s.id}
              href={href}
              onClick={onNavigate}
              title={s.label}
              aria-label={s.label}
              className={cn(
                "grid size-11 place-items-center rounded-xl transition-all duration-200",
                enSeccion
                  ? "bg-brand-accent text-accent-foreground shadow-[0_8px_20px_-8px_rgb(250_204_21/0.7)]"
                  : "text-sidebar-foreground/80 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icono className="size-5" />
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="flex flex-col gap-1.5 px-3 py-4">
      {secciones.map((s) => {
        const Icono = ICONOS[s.icono];
        const unico = s.items.length === 1 && s.items[0].label === s.label;
        if (unico) {
          return (
            <Link key={s.id} href={s.items[0].href} onClick={onNavigate} className={claseLink(s.items[0].href)}>
              <Icono className="size-[1.125rem]" />
              {s.label}
            </Link>
          );
        }
        const abierta = abiertas.includes(s.id);
        const conActivo = s.id === seccionActiva;
        return (
          <div key={s.id}>
            <button
              type="button"
              onClick={() => alternar(s.id)}
              aria-expanded={abierta}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                conActivo ? "bg-white/10 text-white" : "text-sidebar-foreground/80 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icono className={cn("size-[1.125rem]", conActivo && "text-sidebar-primary")} />
              <span className="flex-1 text-left">{s.label}</span>
              <ChevronDown className={cn("size-4 opacity-60 transition-transform duration-200", abierta && "rotate-180")} />
            </button>
            <div className={cn("grid transition-[grid-template-rows] duration-200", abierta ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="overflow-hidden">
                <div className="ml-5 mt-1 space-y-0.5 border-l-2 border-white/10 pl-3">
                  {s.items.map((i) => (
                    <Link
                      key={i.href}
                      href={i.href}
                      onClick={onNavigate}
                      tabIndex={abierta ? 0 : -1}
                      className={cn(claseLink(i.href), "py-1.5")}
                    >
                      {i.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
