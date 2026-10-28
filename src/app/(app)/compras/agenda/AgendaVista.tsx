"use client";

import { useState } from "react";
import { AlertTriangle, CalendarCheck, CalendarClock, ChevronLeft, ChevronRight, MessageCircle, PartyPopper, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { enlaceWhatsApp } from "@/lib/contacto";
import { aFechaIso } from "@/lib/fechas";
import { formatCOP, formatCorto } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import type { AgendaPagos, GrupoAgenda } from "@/modules/compras/agenda";
import { CompraDetalleDialog } from "../CompraDetalleDialog";

const GRUPO: Record<GrupoAgenda, { titulo: string; punto: string; chip: string }> = {
  VENCIDA: { titulo: "Vencidas", punto: "bg-destructive", chip: "bg-coral/25 text-destructive" },
  HOY: { titulo: "Vencen hoy", punto: "bg-accent", chip: "bg-accent/40 text-warning" },
  SEMANA: { titulo: "Próximos 7 días", punto: "bg-primary", chip: "bg-secondary text-primary" },
  MES: { titulo: "Este mes", punto: "bg-primary/60", chip: "bg-secondary text-primary" },
  LUEGO: { titulo: "Más adelante", punto: "bg-muted-foreground/50", chip: "bg-muted text-muted-foreground" },
};
const DIAS_SEMANA = ["L", "M", "X", "J", "V", "S", "D"];

const textoDias = (d: number) => (d < 0 ? `${-d} ${d === -1 ? "día" : "días"} de atraso` : d === 0 ? "vence hoy" : d === 1 ? "vence mañana" : `en ${d} días`);
const fechaLarga = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" }).replace(".", "");

export function AgendaVista() {
  const { datos, recargar } = useLista<AgendaPagos>("/api/purchases/agenda");
  const [mes, setMes] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [dia, setDia] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const hoy = aFechaIso(new Date());

  const items = datos?.items ?? [];
  const porDia = new Map<string, { saldo: number; n: number; vencida: boolean }>();
  for (const i of items) {
    const d = porDia.get(i.vencimiento) ?? { saldo: 0, n: 0, vencida: false };
    d.saldo += i.saldo;
    d.n++;
    d.vencida ||= i.grupo === "VENCIDA";
    porDia.set(i.vencimiento, d);
  }

  const huecos = (new Date(mes.getFullYear(), mes.getMonth(), 1).getDay() + 6) % 7;
  const diasMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas: (string | null)[] = [
    ...Array<null>(huecos).fill(null),
    ...Array.from({ length: diasMes }, (_, i) => aFechaIso(new Date(mes.getFullYear(), mes.getMonth(), i + 1))),
  ];
  const visibles = dia ? items.filter((i) => i.vencimiento === dia) : items;
  const t = datos?.totales;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Agenda de pagos</h1>
        <p className="text-muted-foreground">Cuándo y cuánto debes pagar a cada proveedor, para que nada se venza sin que lo notes.</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {([["VENCIDA", AlertTriangle], ["HOY", CalendarClock], ["SEMANA", CalendarCheck]] as const).map(([g, Icon]) => (
          <Card key={g} className="rounded-2xl">
            <CardContent className="flex items-center gap-4 p-5">
              <div className={cn("grid size-12 shrink-0 place-items-center rounded-xl", GRUPO[g].chip)}><Icon className="size-6" /></div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{GRUPO[g].titulo}</p>
                <p className="truncate font-display text-2xl font-bold">{formatCOP(t?.[g] ?? 0)}</p>
                <p className="text-xs text-muted-foreground">{items.filter((i) => i.grupo === g).length} compras</p>
              </div>
            </CardContent>
          </Card>
        ))}
        <Card className="rounded-2xl bg-gradient-to-br from-secondary to-card">
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total por pagar</p>
            <p className="truncate font-display text-2xl font-bold">{formatCOP(t?.total ?? 0)}</p>
            <p className="text-xs text-muted-foreground">{items.length} compras con saldo</p>
          </CardContent>
        </Card>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="rounded-2xl xl:col-span-1 xl:self-start">
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold first-letter:uppercase">{mes.toLocaleDateString("es-CO", { month: "long", year: "numeric" })}</h3>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}><ChevronLeft /></Button>
                <Button variant="ghost" size="sm" onClick={() => setMes(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Hoy</Button>
                <Button variant="ghost" size="icon" aria-label="Mes siguiente" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}><ChevronRight /></Button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">{DIAS_SEMANA.map((d) => <span key={d} className="py-1">{d}</span>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {celdas.map((c, i) => {
                if (!c) return <span key={`h${i}`} />;
                const info = porDia.get(c);
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!info}
                    onClick={() => setDia(dia === c ? null : c)}
                    title={info ? `${info.n} ${info.n === 1 ? "compra" : "compras"} · ${formatCOP(info.saldo)}` : undefined}
                    className={cn(
                      "relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition-colors",
                      info ? "cursor-pointer font-semibold hover:bg-secondary" : "cursor-default text-muted-foreground",
                      c === hoy && "ring-2 ring-primary",
                      dia === c && "bg-primary text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {Number(c.slice(8))}
                    {info && <span className={cn("absolute bottom-1.5 size-1.5 rounded-full", info.vencida ? "bg-destructive" : "bg-accent", dia === c && "bg-primary-foreground")} />}
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              <span className="mr-1 inline-block size-2 rounded-full bg-destructive" /> vencida
              <span className="ml-3 mr-1 inline-block size-2 rounded-full bg-accent" /> por vencer
            </p>
          </CardContent>
        </Card>

        <div className="space-y-5 xl:col-span-2">
          {dia && (
            <div className="flex items-center justify-between rounded-xl bg-secondary px-4 py-2 text-sm">
              <span>Mostrando lo que vence el <b>{fechaLarga(dia)}</b></span>
              <Button variant="ghost" size="sm" onClick={() => setDia(null)}><X /> Ver todo</Button>
            </div>
          )}
          {datos && items.length === 0 && (
            <Card className="rounded-2xl"><EstadoVacio Icon={PartyPopper} titulo="¡Estás al día!" texto="No tienes pagos pendientes con proveedores." /></Card>
          )}
          {(datos?.grupos ?? []).map((g) => {
            const filas = visibles.filter((i) => i.grupo === g);
            if (filas.length === 0) return null;
            return (
              <section key={g}>
                <div className="mb-2 flex items-baseline justify-between">
                  <h3 className="flex items-center gap-2 font-bold"><span className={cn("size-2.5 rounded-full", GRUPO[g].punto)} />{GRUPO[g].titulo}</h3>
                  <span className="text-sm text-muted-foreground">{formatCorto(filas.reduce((s, f) => s + f.saldo, 0))}</span>
                </div>
                <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
                  {filas.map((f) => {
                    const wa = enlaceWhatsApp(f.telefono, `Hola ${f.proveedor}, te escribo de Super MU sobre la factura ${f.nroFactura ?? `#${f.id}`} por ${formatCOP(f.saldo)}.`);
                    return (
                      <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{f.proveedor}</p>
                          <p className="text-xs text-muted-foreground">
                            {f.nroFactura ? `Factura ${f.nroFactura}` : `Compra #${f.id}`} · {fechaLarga(f.vencimiento)} ·{" "}
                            <span className={cn(f.dias < 0 && "font-semibold text-destructive")}>{textoDias(f.dias)}</span>
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-display text-lg font-bold">{formatCOP(f.saldo)}</p>
                          {f.saldo !== f.total && <p className="text-xs text-muted-foreground">de {formatCOP(f.total)}</p>}
                        </div>
                        <div className="flex gap-2">
                          {wa && (
                            <Button asChild variant="outline" size="icon" aria-label={`Escribir a ${f.proveedor}`}>
                              <a href={wa} target="_blank" rel="noreferrer"><MessageCircle /></a>
                            </Button>
                          )}
                          <Button size="sm" onClick={() => setAbierta(f.id)}>Pagar / ver</Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      {abierta !== null && <CompraDetalleDialog id={abierta} onCerrar={() => setAbierta(null)} onCambio={recargar} />}
    </div>
  );
}
