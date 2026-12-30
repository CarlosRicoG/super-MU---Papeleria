"use client";

import { useCallback, useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { llamarApi } from "@/lib/cliente";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { FilaMargen } from "@/modules/margenes/service";

const ESTADO = {
  BAJO_COSTO: { texto: "Vendes bajo el costo", clase: "tone-danger" },
  SUBIO_COSTO: { texto: "Subió el costo", clase: "tone-warning" },
  MARGEN_BAJO: { texto: "Margen bajo", clase: "tone-warning" },
} as const;

export function MargenesVista() {
  const [objetivo, setObjetivo] = useState("30");
  const [filas, setFilas] = useState<FilaMargen[] | null>(null);
  const [elegidos, setElegidos] = useState<Set<number>>(new Set());
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const n = Number(objetivo);
    if (!Number.isFinite(n) || n < 1 || n > 90) return;
    const res = await llamarApi(`/api/margins?objetivo=${n}`);
    if (!res.ok) return toast.error("No se pudo cargar");
    setFilas((await res.json()).filas);
    setElegidos(new Set());
  }, [objetivo]);

  useEffect(() => {
    const t = setTimeout(() => void cargar(), 300);
    return () => clearTimeout(t);
  }, [cargar]);

  const alternar = (id: number) => setElegidos((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function aplicar() {
    if (!filas) return;
    setGuardando(true);
    try {
      const items = filas.filter((f) => elegidos.has(f.id)).map((f) => ({ productId: f.id, precioVenta: f.sugerido }));
      const res = await llamarApi("/api/margins/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
      const datos = await res.json();
      if (!res.ok) return toast.error(datos.error ?? "No se pudo aplicar");
      toast.success(`${datos.actualizados} precios actualizados`);
      await cargar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Márgenes y precios</h1>
          <p className="text-sm text-muted-foreground">Productos que dejan poca ganancia o a los que les subió el costo, con el precio que recomendamos para recuperar el margen.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          Margen objetivo
          <Input type="number" min={1} max={90} step={1} value={objetivo} onChange={(e) => setObjetivo(e.target.value)} className="w-20" aria-label="Margen objetivo en porcentaje" />%
        </label>
      </div>

      <Card className="overflow-hidden rounded-2xl">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr><th className="w-10 p-3" /><th className="p-3">Producto</th><th className="p-3 text-right">Costo</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">Margen</th><th className="p-3 text-right">Precio sugerido</th></tr>
          </thead>
          <tbody>
            {filas === null && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Calculando…</td></tr>}
            {filas?.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Todos tus productos están por encima del margen objetivo. 🎉</td></tr>}
            {filas?.map((f) => (
              <tr key={f.id} className="border-t">
                <td className="p-3"><input type="checkbox" checked={elegidos.has(f.id)} onChange={() => alternar(f.id)} aria-label={`Elegir ${f.nombre}`} className="size-4 accent-[var(--primary)]" /></td>
                <td className="p-3"><p className="font-medium">{f.nombre}</p><p className="flex items-center gap-2 text-xs text-muted-foreground">{f.categoria} <Badge className={ESTADO[f.estado].clase}>{ESTADO[f.estado].texto}</Badge></p></td>
                <td className="p-3 text-right tabular-nums">{formatCOP(f.costo)}{f.costoAnterior !== null && <span className="block text-xs text-muted-foreground">antes {formatCOP(f.costoAnterior)}</span>}</td>
                <td className="p-3 text-right tabular-nums">{formatCOP(f.precioVenta)}</td>
                <td className={cn("p-3 text-right font-semibold tabular-nums", f.margen <= 0 ? "text-destructive" : "")}>{f.margen}%</td>
                <td className="p-3 text-right font-semibold tabular-nums text-primary">{formatCOP(f.sugerido)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {elegidos.size > 0 && (
        <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 shadow-lg">
          <p className="text-sm"><strong>{elegidos.size}</strong> productos elegidos: su precio de venta subirá al sugerido.</p>
          <Button onClick={aplicar} disabled={guardando}><TrendingUp /> Aplicar precios sugeridos</Button>
        </div>
      )}
    </div>
  );
}
