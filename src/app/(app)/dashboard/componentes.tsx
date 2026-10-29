import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { TarjetaLuz } from "@/components/comunes/TarjetaLuz";
import { formatCorto } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Kpi({
  titulo, valor, detalle, Icon, tono, variacion, indice = 0, serie,
}: {
  titulo: string;
  valor: string;
  detalle?: string;
  Icon: LucideIcon;
  tono: string;
  variacion?: number | null;
  indice?: number;
  serie?: number[];
}) {
  return (
    <TarjetaLuz className="lift group relative animate-fade-up overflow-hidden stagger" style={{ "--i": indice } as React.CSSProperties}>
      <div className="pointer-events-none absolute -right-8 -top-8 size-28 rounded-full bg-primary/[0.06] transition-transform duration-500 group-hover:scale-[2]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-brand transition-transform duration-500 group-hover:scale-x-100" />
      <CardContent className="relative space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div className={cn("grid size-11 place-items-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110", tono)}>
            <Icon className="size-5" />
          </div>
          {variacion != null && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold",
                variacion >= 0 ? "tone-success" : "tone-danger",
              )}
              title="Frente al tramo anterior de igual duración"
            >
              {variacion >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {Math.abs(variacion)}%
            </span>
          )}
        </div>
        <div>
          <p className="eyebrow">{titulo}</p>
          <p className="num mt-2 truncate font-display text-[1.65rem] font-bold leading-none tracking-tight">{valor}</p>
          {detalle && <p className="mt-0.5 text-xs text-muted-foreground">{detalle}</p>}
        </div>
        {serie && serie.length > 1 && <Sparkline valores={serie} />}
      </CardContent>
    </TarjetaLuz>
  );
}

/** Mini línea de tendencia (SVG puro, sin JavaScript en el navegador). */
function Sparkline({ valores }: { valores: number[] }) {
  const max = Math.max(...valores, 1);
  const pts = valores.map((v, i) => `${(i / (valores.length - 1)) * 100},${28 - (v / max) * 24}`);
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="absolute bottom-5 right-5 h-10 w-28 overflow-visible" aria-hidden="true">
      <polygon points={`0,30 ${pts.join(" ")} 100,30`} className="fill-primary/10" />
      <polyline points={pts.join(" ")} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray={1} className="animate-draw stroke-primary" />
    </svg>
  );
}

export function TopProductos({ productos }: { productos: { productId: number; nombre: string; unidades: number; ingresos: number }[] }) {
  if (productos.length === 0) return <p className="text-sm text-muted-foreground">Aún no hay ventas en este período.</p>;
  const max = Math.max(...productos.map((p) => p.ingresos), 1);
  return (
    <ol className="space-y-4">
      {productos.map((p, i) => (
        <li key={p.productId} style={{ "--i": i } as React.CSSProperties} className="stagger flex animate-fade-up items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-secondary/60">
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold", i === 0 ? "bg-brand-accent text-accent-foreground shadow-glow-accent" : "bg-secondary text-primary")}>{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="truncate text-sm font-medium">{p.nombre}</p>
              <p className="shrink-0 text-sm font-semibold">{formatCorto(p.ingresos)}</p>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full origin-left animate-grow-x rounded-full bg-gradient-to-r from-primary to-brand-3" style={{ width: `${(p.ingresos / max) * 100}%`, animationDelay: `${300 + i * 90}ms` }} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{p.unidades} unidades</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function TarjetaAlerta({
  titulo, cantidad, tono, href, vacio, filas,
}: {
  titulo: string;
  cantidad: number;
  tono: string;
  href: string;
  vacio: string;
  filas: { id: number; nombre: string; detalle: string }[];
}) {
  return (
    <Card className="lift animate-fade-up">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={cn("grid min-w-10 place-items-center rounded-xl px-2 py-2 font-display text-lg font-bold", tono)}>{cantidad}</span>
            <h3 className="font-bold">{titulo}</h3>
          </div>
          {cantidad > 0 && (
            <Link href={href} className="text-sm font-semibold text-primary hover:underline">
              Ver todos
            </Link>
          )}
        </div>
        {filas.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">{vacio}</p>
        ) : (
          <ul className="mt-4 divide-y">
            {filas.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="truncate">{f.nombre}</span>
                <span className="shrink-0 text-xs font-medium text-muted-foreground">{f.detalle}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
