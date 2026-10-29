import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { aFechaIso } from "@/lib/fechas";
import { formatCOP, formatCorto } from "@/lib/money";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { cn } from "@/lib/utils";

const COLOR_METODO = ["bg-primary", "bg-accent", "bg-mint", "bg-coral", "bg-brand-3", "bg-sky"];

const diaMes = (fecha: string) =>
  new Date(`${fecha}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");

export function Kpi({
  titulo, valor, detalle, Icon, tono, variacion, indice = 0,
}: {
  titulo: string;
  valor: string;
  detalle?: string;
  Icon: LucideIcon;
  tono: string;
  variacion?: number | null;
  indice?: number;
}) {
  return (
    <Card className="lift group relative animate-fade-up overflow-hidden stagger" style={{ "--i": indice } as React.CSSProperties}>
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
                variacion >= 0 ? "bg-mint/25 text-success" : "bg-coral/25 text-destructive",
              )}
              title="Frente al tramo anterior de igual duración"
            >
              {variacion >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {Math.abs(variacion)}%
            </span>
          )}
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{titulo}</p>
          <p className="truncate font-display text-2xl font-bold tracking-tight">{valor}</p>
          {detalle && <p className="mt-0.5 text-xs text-muted-foreground">{detalle}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export function GraficaVentas({ serie }: { serie: { fecha: string; total: number; ventas: number }[] }) {
  const max = Math.max(...serie.map((d) => d.total), 1);
  const hoyClave = aFechaIso(new Date());
  const marcas = [...new Set([0, Math.floor(serie.length / 2), serie.length - 1])]; // sin repetir en series de 1 o 2 días
  return (
    <div>
      <div className="flex gap-3">
        <div className="flex h-56 flex-col justify-between py-0.5 text-right text-[11px] text-muted-foreground">
          <span>{formatCorto(max)}</span>
          <span>{formatCorto(max / 2)}</span>
          <span>$0</span>
        </div>
        <div className="relative flex h-56 flex-1 items-end gap-[3px] border-b border-l border-dashed border-border/80 pl-1">
          {[25, 50, 75].map((p) => (
            <div key={p} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/50" style={{ bottom: `${p}%` }} />
          ))}
          {serie.map((d, i) => {
            const esHoy = d.fecha === hoyClave;
            return (
              <div key={d.fecha} className="group/barra relative flex h-full flex-1 items-end" title={`${diaMes(d.fecha)}: ${formatCOP(d.total)} · ${d.ventas} ${d.ventas === 1 ? "venta" : "ventas"}`}>
                <div
                  className={cn(
                    "w-full origin-bottom animate-grow-y rounded-t-lg transition-all duration-200 group-hover/barra:brightness-110",
                    esHoy ? "bg-gradient-to-t from-accent-2 to-accent shadow-[0_0_18px_-2px_rgb(250_204_21/0.8)]" : "bg-gradient-to-t from-primary to-brand-3 group-hover/barra:-translate-y-0.5",
                    d.total === 0 && "bg-none bg-muted",
                  )}
                  style={{ height: `${d.total === 0 ? 1.5 : Math.max(3, (d.total / max) * 100)}%`, animationDelay: `${Math.min(i * 18, 700)}ms` }}
                />
              </div>
            );
          })}
        </div>
      </div>
      <div className="ml-12 mt-2 flex justify-between text-[11px] text-muted-foreground">
        {marcas.map((i) => (
          <span key={i}>{serie[i].fecha === hoyClave ? "Hoy" : diaMes(serie[i].fecha)}</span>
        ))}
      </div>
    </div>
  );
}

export function MetodosPago({ metodos }: { metodos: { metodo: string; total: number }[] }) {
  const total = metodos.reduce((s, m) => s + m.total, 0) || 1;
  if (metodos.length === 0) return <p className="text-sm text-muted-foreground">Aún no hay ventas en este período.</p>;
  return (
    <div className="space-y-4">
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-muted p-0.5 [&>div]:rounded-full">
        {metodos.map((m, i) => (
          <div key={m.metodo} className={cn("origin-left animate-grow-x", COLOR_METODO[i % COLOR_METODO.length])} style={{ width: `${(m.total / total) * 100}%`, animationDelay: `${i * 120}ms` }} title={ETIQUETA_METODO[m.metodo] ?? m.metodo} />
        ))}
      </div>
      <ul className="space-y-2.5">
        {metodos.map((m, i) => (
          <li key={m.metodo} className="flex items-center gap-3 text-sm">
            <span className={cn("size-3 shrink-0 rounded-full", COLOR_METODO[i % COLOR_METODO.length])} />
            <span className="flex-1">{ETIQUETA_METODO[m.metodo] ?? m.metodo}</span>
            <span className="font-semibold">{formatCorto(m.total)}</span>
            <span className="w-11 text-right text-xs text-muted-foreground">{Math.round((m.total / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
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
