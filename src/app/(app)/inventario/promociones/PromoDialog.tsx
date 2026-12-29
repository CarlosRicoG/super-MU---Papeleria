"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { llamarApi } from "@/lib/cliente";
import { ETIQUETA_TIPO_PROMO, TIPOS_PROMO } from "@/lib/promos";

type Cat = { id: number; nombre: string };
type Prod = { id: number; nombre: string };
const select = "h-10 w-full rounded-md border bg-background px-2 text-sm";

export function PromoDialog({ onCerrar, onGuardado }: { onCerrar: () => void; onGuardado: () => void }) {
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<string>("LLEVE_PAGUE");
  const [aplica, setAplica] = useState<"producto" | "categoria">("producto");
  const [categorias, setCategorias] = useState<Cat[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Prod[]>([]);
  const [producto, setProducto] = useState<Prod | null>(null);
  const [cantidadMin, setCantidadMin] = useState("3");
  const [valor, setValor] = useState("2");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    llamarApi("/api/categories").then(async (r) => r.ok && setCategorias((await r.json()).categories)).catch(() => {});
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return void setResultados([]);
    const t = setTimeout(async () => {
      const r = await llamarApi(`/api/products?tipo=VENTA&pageSize=6&q=${encodeURIComponent(q.trim())}`).catch(() => null);
      if (r?.ok) setResultados((await r.json()).items);
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const ayuda = tipo === "LLEVE_PAGUE" ? "Ej: lleve 3, pague 2 (3x2)." : tipo === "PORCENTAJE" ? "Ej: 10 % de descuento desde 1 unidad." : "Ej: desde 12 unidades, cada una a $900.";
  const etiquetaValor = tipo === "LLEVE_PAGUE" ? "Paga (unidades)" : tipo === "PORCENTAJE" ? "Porcentaje (%)" : "Precio por unidad ($)";

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (aplica === "producto" && !producto) return void toast.error("Elige el producto");
    if (aplica === "categoria" && !categoryId) return void toast.error("Elige la categoría");
    setGuardando(true);
    try {
      const res = await llamarApi("/api/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre, tipo, cantidadMin: Number(cantidadMin), valor: Number(valor),
          ...(aplica === "producto" ? { productId: producto!.id } : { categoryId: Number(categoryId) }),
          desde: desde || null, hasta: hasta || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo crear la promoción");
      toast.success("Promoción creada");
      onGuardado();
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Nueva promoción</DialogTitle>
            <DialogDescription>El punto de venta la aplica solo cuando el carrito cumple la regla. Por producto se aplica la que más descuente.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="p-nombre">Nombre</Label>
            <Input id="p-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="3x2 en cuadernos" required autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="p-tipo">Tipo</Label>
              <select id="p-tipo" value={tipo} onChange={(e) => { setTipo(e.target.value); setCantidadMin(e.target.value === "PORCENTAJE" ? "1" : "3"); setValor(e.target.value === "LLEVE_PAGUE" ? "2" : e.target.value === "PORCENTAJE" ? "10" : ""); }} className={select}>
                {TIPOS_PROMO.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO_PROMO[t]}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-aplica">Aplica a</Label>
              <select id="p-aplica" value={aplica} onChange={(e) => setAplica(e.target.value as "producto" | "categoria")} className={select}>
                <option value="producto">Un producto</option>
                <option value="categoria">Una categoría</option>
              </select>
            </div>
          </div>
          {aplica === "categoria" ? (
            <select aria-label="Categoría" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={select}>
              <option value="">Elige la categoría…</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          ) : producto ? (
            <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-sm"><span className="font-medium">{producto.nombre}</span><button type="button" className="text-xs text-primary hover:underline" onClick={() => setProducto(null)}>Cambiar</button></div>
          ) : (
            <div className="relative">
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar el producto…" aria-label="Buscar producto" />
              {resultados.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-popover shadow-lg">
                  {resultados.map((p) => <li key={p.id}><button type="button" onClick={() => { setProducto(p); setQ(""); setResultados([]); }} className="w-full px-3 py-2 text-left text-sm hover:bg-secondary">{p.nombre}</button></li>)}
                </ul>
              )}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="p-min">{tipo === "LLEVE_PAGUE" ? "Lleva (unidades)" : "Desde (unidades)"}</Label><Input id="p-min" type="number" min={1} value={cantidadMin} onChange={(e) => setCantidadMin(e.target.value)} required /></div>
            <div className="space-y-2"><Label htmlFor="p-valor">{etiquetaValor}</Label><Input id="p-valor" type="number" min={1} value={valor} onChange={(e) => setValor(e.target.value)} required /></div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">{ayuda}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="p-desde">Desde (opcional)</Label><Input id="p-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="p-hasta">Hasta (opcional)</Label><Input id="p-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Crear promoción"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
