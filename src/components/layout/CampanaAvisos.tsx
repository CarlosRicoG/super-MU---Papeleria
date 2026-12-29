"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Bell, CheckCircle2, Info, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { llamarApi } from "@/lib/cliente";
import { cn } from "@/lib/utils";
import type { Avisos } from "@/modules/avisos/service";

const ESTILO = {
  alta: { Icon: AlertTriangle, caja: "tone-danger" },
  media: { Icon: AlertTriangle, caja: "tone-warning" },
  info: { Icon: Info, caja: "bg-secondary text-primary" },
} as const;

/** Campana de la barra superior: lo que necesita atención (stock, pagos vencidos, caja). Se actualiza al navegar. */
export function CampanaAvisos() {
  const [datos, setDatos] = useState<Avisos | null>(null);
  const [abierta, setAbierta] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const ruta = usePathname();

  useEffect(() => {
    let vigente = true;
    llamarApi("/api/notices")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => vigente && d && setDatos(d))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [ruta]);

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierta(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierta(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierta]);

  async function enviarResumen() {
    const res = await llamarApi("/api/notices/summary").catch(() => null);
    if (!res?.ok) return void toast.error("No se pudo preparar el resumen");
    const { texto } = await res.json();
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener,noreferrer");
  }

  const pendientes = datos?.pendientes ?? 0;
  return (
    <div ref={caja} className="relative">
      <Button variant="ghost" size="icon" aria-label={pendientes ? `Avisos: ${pendientes} pendientes` : "Avisos"} aria-expanded={abierta} onClick={() => setAbierta((a) => !a)} className="relative">
        <Bell />
        {pendientes > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-4 text-white">{pendientes > 9 ? "9+" : pendientes}</span>
        )}
      </Button>
      {abierta && (
        <div className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-2xl border bg-popover shadow-xl">
          <p className="border-b px-4 py-3 font-bold">Avisos</p>
          {!datos ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Cargando…</p>
          ) : datos.items.length === 0 ? (
            <div className="grid place-items-center gap-1 px-4 py-8 text-center">
              <CheckCircle2 className="size-8 text-success" />
              <p className="text-sm font-medium">Todo en orden</p>
              <p className="text-xs text-muted-foreground">No hay nada pendiente por ahora.</p>
            </div>
          ) : (
            <ul className="max-h-96 divide-y overflow-y-auto">
              {datos.items.map((a) => {
                const { Icon, caja: tono } = ESTILO[a.nivel];
                return (
                  <li key={a.id}>
                    <Link href={a.href} onClick={() => setAbierta(false)} className="flex items-start gap-3 px-4 py-3 hover:bg-secondary/60">
                      <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg", tono)}><Icon className="size-4" /></span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{a.titulo}</span>
                        <span className="block text-xs text-muted-foreground">{a.detalle}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" onClick={enviarResumen} className="flex w-full items-center justify-center gap-2 border-t px-4 py-2.5 text-sm font-medium text-primary hover:bg-secondary/60">
            <MessageCircle className="size-4 text-success" /> Enviar resumen del día por WhatsApp
          </button>
        </div>
      )}
    </div>
  );
}
