import Link from "next/link";
import { CalendarRange, FileText } from "lucide-react";
import { PRESETS_PERIODO } from "@/lib/fechas";
import { cn } from "@/lib/utils";

/** Selector de período del dashboard: enlaces (`?p=`) y un rango propio (`?desde=&hasta=`), sin JavaScript en el cliente. */
export function SelectorPeriodo({ activo, desde, hasta, hoy, informeHref }: { activo: string; desde: string; hasta: string; hoy: string; informeHref: string }) {
  const chip = "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS_PERIODO.map((p) => (
        <Link key={p.id} href={`/dashboard?p=${p.id}`} className={cn(chip, activo === p.id ? "bg-brand text-primary-foreground shadow-[0_6px_16px_-6px_rgb(124_58_237/0.6)]" : "bg-card text-muted-foreground ring-1 ring-border hover:text-foreground")}>
          {p.etiqueta}
        </Link>
      ))}
      <form method="get" action="/dashboard" className={cn("flex flex-wrap items-center gap-2 rounded-full pl-3 pr-1 py-1 ring-1", activo === "rango" ? "bg-primary/10 ring-primary" : "bg-card ring-border")}>
        <CalendarRange className="size-4 text-muted-foreground" />
        <input type="date" name="desde" defaultValue={activo === "rango" ? desde : ""} max={hoy} required aria-label="Desde" className="h-8 rounded-md bg-transparent px-1 text-sm outline-none" />
        <span className="text-muted-foreground">→</span>
        <input type="date" name="hasta" defaultValue={activo === "rango" ? hasta : ""} max={hoy} required aria-label="Hasta" className="h-8 rounded-md bg-transparent px-1 text-sm outline-none" />
        <button type="submit" className={cn(chip, "bg-brand text-primary-foreground hover:brightness-110")}>Ver</button>
      </form>
      <Link href={informeHref} target="_blank" className={cn(chip, "ml-auto inline-flex items-center gap-1.5 bg-card text-primary ring-1 ring-border hover:bg-secondary")}>
        <FileText className="size-4" /> Informe imprimible
      </Link>
    </div>
  );
}
