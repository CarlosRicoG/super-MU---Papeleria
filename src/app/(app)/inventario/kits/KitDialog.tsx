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

type Prod = { id: number; nombre: string; precioCompra: number; precioVenta: number; esKit?: boolean };
type Linea = Prod & { cantidad: number };

export function KitDialog({ onCerrar, onGuardado }: { onCerrar: () => void; onGuardado: () => void }) {
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [categorias, setCategorias] = useState<{ id: number; nombre: string }[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Prod[]>([]);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    llamarApi("/api/categories").then(async (r) => {
      if (!r.ok) return;
      const cats = (await r.json()).categories;
      setCategorias(cats);
      if (cats[0]) setCategoryId(String(cats[0].id));
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return void setResultados([]);
    const t = setTimeout(async () => {
      const r = await llamarApi(`/api/products?pageSize=6&q=${encodeURIComponent(q.trim())}`).catch(() => null);
      if (r?.ok) setResultados(((await r.json()).items as Prod[]).filter((p) => !p.esKit));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const costo = lineas.reduce((s, l) => s + l.precioCompra * l.cantidad, 0);
  const suelto = lineas.reduce((s, l) => s + l.precioVenta * l.cantidad, 0);
  const ganancia = Number(precio) - costo;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (lineas.length === 0) return void toast.error("Agrega al menos un componente");
    setGuardando(true);
    try {
      const res = await llamarApi("/api/kits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, categoryId: Number(categoryId), precioVenta: Number(precio), componentes: lineas.map((l) => ({ productId: l.id, cantidad: l.cantidad })) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo crear el kit");
      toast.success("Kit creado");
      onGuardado();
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
            <DialogTitle>Nuevo kit</DialogTitle>
            <DialogDescription>El stock del kit se calcula con el de sus componentes; no se compra ni se ajusta aparte.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="k-nombre">Nombre</Label><Input id="k-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Kit escolar primaria" required autoFocus /></div>
            <div className="space-y-2">
              <Label htmlFor="k-cat">Categoría</Label>
              <select id="k-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-10 w-full rounded-md border bg-background px-2 text-sm">{categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
            </div>
            <div className="space-y-2"><Label htmlFor="k-precio">Precio de venta del kit</Label><Input id="k-precio" type="number" min={1} step={100} value={precio} onChange={(e) => setPrecio(e.target.value)} required /></div>
          </div>
          <div className="relative">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto para agregar al kit…" aria-label="Buscar componente" />
            {resultados.length > 0 && (
              <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-popover shadow-lg">
                {resultados.map((p) => <li key={p.id}><button type="button" onClick={() => { setLineas((ls) => (ls.some((l) => l.id === p.id) ? ls : [...ls, { ...p, cantidad: 1 }])); setQ(""); setResultados([]); }} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-secondary"><span className="truncate">{p.nombre}</span><span className="text-muted-foreground">{formatCOP(p.precioVenta)}</span></button></li>)}
              </ul>
            )}
          </div>
          {lineas.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {lineas.map((l) => (
                <li key={l.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="flex-1 truncate">{l.nombre}</span>
                  <Input type="number" min={1} value={l.cantidad} onChange={(e) => setLineas((ls) => ls.map((x) => (x.id === l.id ? { ...x, cantidad: Math.max(Math.floor(Number(e.target.value)) || 1, 1) } : x)))} aria-label={`Cantidad de ${l.nombre}`} className="h-8 w-20 text-right" />
                  <button type="button" onClick={() => setLineas((ls) => ls.filter((x) => x.id !== l.id))} aria-label={`Quitar ${l.nombre}`} className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
                </li>
              ))}
              <li className="grid gap-x-4 bg-secondary/50 px-3 py-2 text-xs sm:grid-cols-3">
                <span>Por separado cuesta {formatCOP(suelto)}</span>
                <span>Costo {formatCOP(costo)}</span>
                <span className={ganancia >= 0 ? "text-success" : "text-destructive"}>{precio ? `Ganas ${formatCOP(ganancia)}` : "Pon el precio para ver tu ganancia"}</span>
              </li>
            </ul>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Crear kit"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
