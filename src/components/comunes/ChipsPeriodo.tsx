"use client";

import { PRESETS_PERIODO, rangoPreset } from "@/lib/fechas";
import { cn } from "@/lib/utils";

/** Atajos de período (Hoy, Ayer, …). El que coincide con el rango actual se ve activo. */
export function ChipsPeriodo({ desde, hasta, onElegir }: { desde: string; hasta: string; onElegir: (desde: string, hasta: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Período">
      {PRESETS_PERIODO.map((pr) => {
        const r = rangoPreset(pr.id);
        const activo = r.desde === desde && r.hasta === hasta;
        return (
          <button
            key={pr.id}
            type="button"
            aria-pressed={activo}
            onClick={() => onElegir(r.desde, r.hasta)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-all duration-200 active:scale-95",
              activo
                ? "bg-brand text-primary-foreground shadow-[0_6px_16px_-6px_rgb(124_58_237/0.6)]"
                : "bg-card text-muted-foreground ring-1 ring-border hover:-translate-y-0.5 hover:text-foreground hover:ring-primary/40",
            )}
          >
            {pr.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
