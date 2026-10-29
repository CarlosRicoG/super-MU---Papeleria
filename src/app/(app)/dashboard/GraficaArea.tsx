"use client";

import { useId, useMemo, useState } from "react";
import { aFechaIso } from "@/lib/fechas";
import { formatCOP, formatCorto } from "@/lib/money";
import { cn } from "@/lib/utils";

type Punto = { fecha: string; total: number; ventas: number };

const W = 800;
const H = 260;
const TOPE = 14; // aire arriba para que el pico no toque el borde

const diaMes = (fecha: string) =>
  new Date(`${fecha}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");

/** Curva suave (Catmull-Rom → Bézier) que pasa por todos los puntos sin pasarse de los límites. */
function curva(pts: { x: number; y: number }[]) {
  if (pts.length === 1) return `M0 ${pts[0].y} L${W} ${pts[0].y}`;
  const limita = (y: number) => Math.min(Math.max(y, 0), H);
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += ` C${p1.x + (p2.x - p0.x) / 6} ${limita(p1.y + (p2.y - p0.y) / 6)} ${p2.x - (p3.x - p1.x) / 6} ${limita(p2.y - (p3.y - p1.y) / 6)} ${p2.x} ${p2.y}`;
  }
  return d;
}

export function GraficaArea({ serie }: { serie: Punto[] }) {
  const id = useId().replace(/:/g, "");
  const [activo, setActivo] = useState<number | null>(null);
  const hoyClave = aFechaIso(new Date());
  const n = serie.length;
  const max = Math.max(...serie.map((d) => d.total), 1);

  const pts = useMemo(
    () => serie.map((d, i) => ({ x: n === 1 ? W / 2 : (i / (n - 1)) * W, y: H - (d.total / max) * (H - TOPE) })),
    [serie, n, max],
  );
  const linea = useMemo(() => curva(pts), [pts]);
  const area = `${linea} L${pts[n - 1]?.x ?? W} ${H} L${pts[0]?.x ?? 0} ${H} Z`;
  const marcas = [...new Set([0, Math.floor(n / 2), n - 1])];

  function mover(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const rel = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
    setActivo(n === 1 ? 0 : Math.round(rel * (n - 1)));
  }

  const sel = activo !== null ? serie[activo] : null;
  const px = activo !== null ? (pts[activo].x / W) * 100 : 0;
  const py = activo !== null ? (pts[activo].y / H) * 100 : 0;

  return (
    <div>
      <div className="flex gap-3">
        <div className="num flex h-64 flex-col justify-between py-0.5 text-right text-[11px] text-muted-foreground">
          <span>{formatCorto(max)}</span>
          <span>{formatCorto(max / 2)}</span>
          <span>$0</span>
        </div>

        <div className="relative h-64 flex-1 cursor-crosshair touch-pan-y" onPointerMove={mover} onPointerLeave={() => setActivo(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" role="img" aria-label="Ventas por día">
            <defs>
              <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: "var(--chart-1)", stopOpacity: 0.38 }} />
                <stop offset="1" style={{ stopColor: "var(--chart-1)", stopOpacity: 0 }} />
              </linearGradient>
              <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" style={{ stopColor: "var(--brand-2)" }} />
                <stop offset="0.6" style={{ stopColor: "var(--brand-3)" }} />
                <stop offset="1" style={{ stopColor: "var(--pink)" }} />
              </linearGradient>
            </defs>
            {[0, 25, 50, 75, 100].map((p) => (
              <line key={p} x1="0" x2={W} y1={(H * p) / 100} y2={(H * p) / 100} stroke="var(--border)" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" opacity={p === 100 ? 1 : 0.7} />
            ))}
            <path d={area} fill={`url(#${id}a)`} className="animate-fade-in [animation-delay:500ms]" />
            <path d={linea} fill="none" stroke={`url(#${id}l)`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} className="animate-draw" vectorEffect="non-scaling-stroke" />
            {activo !== null && <line x1={pts[activo].x} x2={pts[activo].x} y1="0" y2={H} stroke="var(--primary)" strokeOpacity="0.45" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />}
          </svg>

          {/* punto del día marcado y punto de hoy: HTML para que no se deformen con el ancho */}
          {serie.map((d, i) =>
            d.fecha === hoyClave && activo !== i ? (
              <span key={d.fecha} className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 animate-pulse-ring rounded-full border-2 border-card bg-accent" style={{ left: `${(pts[i].x / W) * 100}%`, top: `${(pts[i].y / H) * 100}%` }} />
            ) : null,
          )}
          {sel && (
            <>
              <span className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-primary shadow-glow" style={{ left: `${px}%`, top: `${py}%` }} />
              <div
                className="glass pointer-events-none absolute z-10 -translate-x-1/2 rounded-xl px-3 py-2 text-xs shadow-lift"
                style={{ left: `clamp(64px, ${px}%, calc(100% - 64px))`, top: `max(${py}% - 76px, -8px)`, transform: "translateX(-50%)" }}
              >
                <p className="eyebrow !text-[10px]">{sel.fecha === hoyClave ? "Hoy" : diaMes(sel.fecha)}</p>
                <p className="num mt-1.5 font-display text-base font-bold leading-none">{formatCOP(sel.total)}</p>
                <p className="mt-1 text-muted-foreground">{sel.ventas} {sel.ventas === 1 ? "venta" : "ventas"}</p>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="ml-12 mt-2 flex justify-between text-[11px] text-muted-foreground">
        {marcas.map((i) => (
          <span key={i} className={cn(serie[i].fecha === hoyClave && "font-semibold text-foreground")}>{serie[i].fecha === hoyClave ? "Hoy" : diaMes(serie[i].fecha)}</span>
        ))}
      </div>
    </div>
  );
}
