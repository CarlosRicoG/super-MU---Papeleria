"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, LayoutDashboard, ShieldCheck, ShoppingCart, Truck, Wallet, type LucideIcon } from "lucide-react";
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

export function NavContenido({ secciones, onNavigate }: { secciones: SeccionMenu[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const hrefs = secciones.flatMap((s) => s.items.map((i) => i.href));
  const activo = hrefs
    .filter((h) => pathname === h || pathname.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length)[0];

  const clase = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
      activo === href
        ? "bg-sidebar-primary text-accent-foreground shadow-sm"
        : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white",
    );

  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      {secciones.map((s) => {
        const Icono = ICONOS[s.icono];
        const unico = s.items.length === 1 && s.items[0].label === s.label;
        if (unico) {
          return (
            <Link key={s.id} href={s.items[0].href} onClick={onNavigate} className={clase(s.items[0].href)}>
              <Icono className="size-4.5" />
              {s.label}
            </Link>
          );
        }
        return (
          <div key={s.id} className="space-y-1">
            <p className="flex items-center gap-2 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
              <Icono className="size-3.5" />
              {s.label}
            </p>
            {s.items.map((i) => (
              <Link key={i.href} href={i.href} onClick={onNavigate} className={clase(i.href)}>
                <span className="ml-6">{i.label}</span>
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
