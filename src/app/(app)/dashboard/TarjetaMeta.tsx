"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Target, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { llamarApi } from "@/lib/cliente";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProgresoMeta } from "@/modules/metas/service";

const ESTADO = {
  CUMPLIDA: { texto: "¡Meta cumplida!", chip: "tone-success", barra: "bg-mint" },
  ADELANTE: { texto: "Vas adelantado", chip: "tone-success", barra: "bg-primary" },
  ATRASADA: { texto: "Vas por debajo del ritmo", chip: "tone-danger", barra: "bg-primary" },
} as const;

/** Anillo de progreso: el trazo se dibuja al entrar y una marca indica dónde debería ir hoy. */
function AnilloMeta({ porcentaje, avance, ritmo, cumplida }: { porcentaje: number; avance: number; ritmo: number; cumplida: boolean }) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const ang = (ritmo / 100) * 2 * Math.PI;
  return (
    <div className="relative grid size-40 shrink-0 place-items-center" role="progressbar" aria-valuenow={Math.round(avance)} aria-valuemin={0} aria-valuemax={100} aria-label="Avance de la meta">
      <svg viewBox="0 0 130 130" className="size-full -rotate-90">
        <defs>
          <linearGradient id="anillo-meta" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={cumplida ? "#34d399" : "#7c3aed"} />
            <stop offset="1" stopColor={cumplida ? "#facc15" : "#f472b6"} />
          </linearGradient>
        </defs>
        <circle cx="65" cy="65" r={R} fill="none" stroke="var(--muted)" strokeWidth="13" />
        <circle
          cx="65" cy="65" r={R} fill="none" stroke="url(#anillo-meta)" strokeWidth="13" strokeLinecap="round"
          strokeDasharray={`${(avance / 100) * C} ${C}`} className="animate-ring drop-shadow-[0_0_8px_rgb(168_85_247/0.55)]"
          style={{ "--c": C } as React.CSSProperties}
        />
        {!cumplida && <circle cx={65 + R * Math.cos(ang)} cy={65 + R * Math.sin(ang)} r="4.5" className="fill-foreground stroke-card" strokeWidth="2" />}
      </svg>
      <div className="absolute text-center">
        <p className="num font-display text-4xl font-bold leading-none">{porcentaje}<span className="text-xl">%</span></p>
        <p className="eyebrow mt-1.5 !text-[10px]">{cumplida ? "¡Meta!" : "de la meta"}</p>
      </div>
    </div>
  );
}

export function TarjetaMeta({ p, mesNombre }: { p: ProgresoMeta; mesNombre: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [valor, setValor] = useState("");
  const [guardando, setGuardando] = useState(false);
  const numero = Number(valor);
  const valido = Number.isInteger(numero) && numero > 0;

  function abrir() {
    setValor(String(p.meta ?? p.sugerida ?? ""));
    setAbierto(true);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido) return;
    setGuardando(true);
    try {
      const res = await llamarApi("/api/goals", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ventas: numero }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo guardar la meta");
      toast.success("Meta guardada");
      setAbierto(false);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  const conMeta = p.meta !== null && p.estado !== null;
  const est = conMeta ? ESTADO[p.estado!] : null;
  const avance = conMeta ? Math.min(100, p.porcentaje ?? 0) : 0;
  const ritmo = conMeta && p.meta ? Math.min(100, ((p.esperadoAlDia ?? 0) / p.meta) * 100) : 0;

  return (
    <>
      <Card variant="raised">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl tone-warning">{p.estado === "CUMPLIDA" ? <Trophy className="size-5" /> : <Target className="size-5" />}</div>
              <div>
                <h3 className="font-bold">Meta de {mesNombre}</h3>
                {conMeta && <p className="text-xs text-muted-foreground">Día {p.dia} de {p.diasMes}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {est && <span className={cn("rounded-full px-3 py-1 text-xs font-bold", est.chip)}>{est.texto}</span>}
              <Button variant="outline" size="sm" onClick={abrir}><Pencil /> {conMeta ? "Cambiar" : "Definir meta"}</Button>
            </div>
          </div>

          {conMeta && est ? (
            <>
              <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-4">
                <AnilloMeta porcentaje={p.porcentaje ?? 0} avance={avance} ritmo={ritmo} cumplida={p.estado === "CUMPLIDA"} />
                <div className="min-w-0 flex-1">
                  <p className="eyebrow">Vendido este mes</p>
                  <p className="num mt-2 font-display text-4xl font-bold leading-none">{formatCOP(p.vendido)}</p>
                  <p className="mt-2 text-sm text-muted-foreground">de una meta de <b className="text-foreground">{formatCOP(p.meta!)}</b></p>
                  {p.estado !== "CUMPLIDA" && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-foreground/60" /> La marca del anillo es el ritmo esperado para hoy</p>}
                </div>
              </div>
              <dl className="mt-5 grid gap-3 border-t pt-4 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-muted-foreground">Ritmo esperado hoy</dt><dd className="font-semibold">{formatCOP(p.esperadoAlDia ?? 0)}</dd></div>
                <div>
                  <dt className="text-xs text-muted-foreground">{p.estado === "CUMPLIDA" ? "Superaste la meta por" : "Faltan"}</dt>
                  <dd className="font-semibold">{p.estado === "CUMPLIDA" ? formatCOP(p.vendido - p.meta!) : formatCOP(p.faltan ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{p.estado === "CUMPLIDA" ? "Proyección de cierre" : p.diasRestantes > 0 ? `Por día (${p.diasRestantes} días)` : "Cierre de mes"}</dt>
                  <dd className="font-semibold">{p.estado === "CUMPLIDA" ? formatCOP(p.proyeccion) : formatCOP(p.necesarioPorDia ?? 0)}</dd>
                </div>
              </dl>
              {p.estado !== "CUMPLIDA" && p.diasRestantes > 0 && <p className="mt-3 text-xs text-muted-foreground">A este ritmo cerrarías el mes en {formatCOP(p.proyeccion)}.</p>}
            </>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Ponle una meta de ventas al mes y verás aquí cómo vas, cuánto falta y cuánto vender por día.
              {p.sugerida ? <> Con tus últimos meses, <b className="text-foreground">{formatCOP(p.sugerida)}</b> es una meta razonable.</> : null}
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="sm:max-w-sm">
          <form onSubmit={guardar} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Meta de ventas de {mesNombre}</DialogTitle>
              <DialogDescription>¿Cuánto quieres vender este mes? Puedes cambiarla cuando quieras.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="meta-valor">Meta en pesos</Label>
              <Input id="meta-valor" type="number" inputMode="numeric" min={1} step={1} autoFocus value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ej. 30000000" />
              {valido && <p className="text-xs text-muted-foreground">{formatCOP(numero)}</p>}
              {p.sugerida && <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={() => setValor(String(p.sugerida))}>Usar la sugerida: {formatCOP(p.sugerida)}</button>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
              <Button type="submit" disabled={!valido || guardando}>{guardando && <Loader2 className="animate-spin" />} Guardar meta</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
