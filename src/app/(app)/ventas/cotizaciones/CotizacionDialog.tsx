"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { llamarApi } from "@/lib/cliente";
import { formatCOP } from "@/lib/money";

type Prod = { id: number; nombre: string; precioVenta: number };
type Linea = Prod & { cantidad: number };

export function CotizacionDialog({ onCerrar, onGuardado }: { onCerrar: () => void; onGuardado: (id: number) => void }) {
  const [cliente, setCliente] = useState("");
  const [dias, setDias] = useState("15");
  const [notas, setNotas] = useState("");
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Prod[]>([]);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) return void setResultados([]);
    const t = setTimeout(async () => {
      const r = await llamarApi(`/api/products?tipo=VENTA&pageSize=6&q=${encodeURIComponent(q.trim())}`).catch(() => null);
      if (r?.ok) setResultados((await r.json()).items);
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const total = lineas.reduce((s, l) => s + l.precioVenta * l.cantidad, 0);
  const agregar = (p: Prod) => { setLineas((ls) => (ls.some((l) => l.id === p.id) ? ls : [...ls, { ...p, cantidad: 1 }])); setQ(""); setResultados([]); };

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (lineas.length === 0) return void toast.error("Agrega al menos un producto");
    setGuardando(true);
    try {
      const res = await llamarApi("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cliente, validezDias: Number(dias) || 15, notas, items: lineas.map((l) => ({ productId: l.id, cantidad: l.cantidad })) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo crear la cotización");
      toast.success(`Cotización #${data.quote.nro} creada`);
      onGuardado(data.quote.id);
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Nueva cotización</DialogTitle>
            <DialogDescription>Los precios quedan congelados a hoy; al venderla se usan los precios vigentes.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <div className="space-y-2"><Label htmlFor="q-cli">Para quién es</Label><Input id="q-cli" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Colegio San José" required autoFocus /></div>
            <div className="space-y-2"><Label htmlFor="q-dias">Vale (días)</Label><Input id="q-dias" type="number" min={1} max={180} value={dias} onChange={(e) => setDias(e.target.value)} /></div>
          </div>
          <div className="relative">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto para agregar…" aria-label="Buscar producto" />
            {resultados.length > 0 && (
              <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-popover shadow-lg">
                {resultados.map((p) => <li key={p.id}><button type="button" onClick={() => agregar(p)} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-secondary"><span className="truncate">{p.nombre}</span><span className="text-muted-foreground">{formatCOP(p.precioVenta)}</span></button></li>)}
              </ul>
            )}
          </div>
          {lineas.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {lineas.map((l) => (
                <li key={l.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="flex-1 truncate">{l.nombre}</span>
                  <Input type="number" min={1} value={l.cantidad} onChange={(e) => setLineas((ls) => ls.map((x) => (x.id === l.id ? { ...x, cantidad: Math.max(Math.floor(Number(e.target.value)) || 1, 1) } : x)))} aria-label={`Cantidad de ${l.nombre}`} className="h-8 w-20 text-right" />
                  <b className="w-24 text-right">{formatCOP(l.precioVenta * l.cantidad)}</b>
                  <button type="button" onClick={() => setLineas((ls) => ls.filter((x) => x.id !== l.id))} aria-label={`Quitar ${l.nombre}`} className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
                </li>
              ))}
              <li className="flex justify-between bg-secondary/50 px-3 py-2 font-bold"><span>Total</span><span>{formatCOP(total)}</span></li>
            </ul>
          )}
          <div className="space-y-2"><Label htmlFor="q-notas">Notas (opcional)</Label><Input id="q-notas" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Entrega en 3 días hábiles, pago contra entrega…" /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Crear cotización"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
