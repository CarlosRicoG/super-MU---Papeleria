"use client";

import { useState } from "react";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCorto } from "@/lib/money";
import { cn } from "@/lib/utils";

const R = 46;
const C = 2 * Math.PI * R;
const HUECO = 2.5; // separación entre porciones, en unidades del trazo

/** Rosca de métodos de pago: pasa el cursor sobre una porción (o su fila) y el centro cuenta los detalles. */
export function MetodosPago({ metodos }: { metodos: { metodo: string; total: number }[] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const total = metodos.reduce((s, m) => s + m.total, 0);
  if (metodos.length === 0) return <p className="text-sm text-muted-foreground">Aún no hay ventas en este período.</p>;

  let acumulado = 0;
  const porciones = metodos.map((m, i) => {
    const fraccion = m.total / total;
    const largo = Math.max(fraccion * C - HUECO, 0.5);
    const desplazamiento = -acumulado * C;
    acumulado += fraccion;
    return { ...m, i, fraccion, largo, desplazamiento };
  });
  const sel = activo !== null ? porciones[activo] : null;

  return (
    <div className="space-y-5">
      <div className="relative mx-auto grid size-44 place-items-center">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90 animate-pop" role="img" aria-label="Reparto por método de pago">
          <circle cx="60" cy="60" r={R} fill="none" stroke="var(--muted)" strokeWidth="14" />
          {porciones.map((p) => (
            <circle
              key={p.metodo}
              cx="60" cy="60" r={R} fill="none"
              stroke={`var(--chart-${(p.i % 6) + 1})`}
              strokeWidth={activo === p.i ? 18 : 14}
              strokeDasharray={`${p.largo} ${C}`}
              strokeDashoffset={p.desplazamiento}
              className={cn("cursor-pointer transition-all duration-300", activo !== null && activo !== p.i && "opacity-35")}
              onPointerEnter={() => setActivo(p.i)}
              onPointerLeave={() => setActivo(null)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute text-center">
          <p className="eyebrow !text-[10px]">{sel ? ETIQUETA_METODO[sel.metodo] ?? sel.metodo : "Total"}</p>
          <p className="num mt-1.5 font-display text-2xl font-bold leading-none">{formatCorto(sel ? sel.total : total)}</p>
          {sel && <p className="mt-1 text-xs text-muted-foreground">{Math.round(sel.fraccion * 100)}%</p>}
        </div>
      </div>

      <ul className="space-y-1">
        {porciones.map((p) => (
          <li
            key={p.metodo}
            onPointerEnter={() => setActivo(p.i)}
            onPointerLeave={() => setActivo(null)}
            className={cn("flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors", activo === p.i && "bg-secondary")}
          >
            <span className="size-3 shrink-0 rounded-full" style={{ background: `var(--chart-${(p.i % 6) + 1})` }} />
            <span className="flex-1">{ETIQUETA_METODO[p.metodo] ?? p.metodo}</span>
            <span className="num font-semibold">{formatCorto(p.total)}</span>
            <span className="num w-11 text-right text-xs text-muted-foreground">{Math.round(p.fraccion * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
