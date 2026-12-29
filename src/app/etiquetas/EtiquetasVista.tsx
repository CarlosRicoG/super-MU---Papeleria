"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Printer, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { llamarApi } from "@/lib/cliente";
import { esCode128B, svgCode128 } from "@/lib/code128";
import { formatCOP } from "@/lib/money";

type Prod = { id: number; nombre: string; sku: string | null; barcode: string | null; precioVenta: number };
type Item = { prod: Prod; copias: number };

const TAMANOS = [
  { id: "50x30", etiqueta: "50 × 30 mm (rollo térmico)", w: 50, h: 30 },
  { id: "40x25", etiqueta: "40 × 25 mm (rollo pequeño)", w: 40, h: 25 },
  { id: "70x35", etiqueta: "70 × 35 mm (hoja de etiquetas)", w: 70, h: 35 },
];

/** Lo que se codifica: el código de barras del producto, o su SKU, o un código interno. */
export const codigoDe = (p: Prod) => [p.barcode, p.sku, `MU${p.id}`].map((c) => c?.trim()).find((c) => c && esCode128B(c))!;

export function EtiquetasVista() {
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Prod[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [tamano, setTamano] = useState("50x30");
  const [conPrecio, setConPrecio] = useState(true);
  const t = TAMANOS.find((x) => x.id === tamano)!;

  useEffect(() => {
    if (q.trim().length < 2) return void setResultados([]);
    const timer = setTimeout(async () => {
      const r = await llamarApi(`/api/products?tipo=VENTA&pageSize=8&q=${encodeURIComponent(q.trim())}`).catch(() => null);
      if (r?.ok) setResultados((await r.json()).items);
    }, 200);
    return () => clearTimeout(timer);
  }, [q]);

  const agregar = (p: Prod) => {
    setItems((xs) => (xs.some((x) => x.prod.id === p.id) ? xs : [...xs, { prod: p, copias: 1 }]));
    setQ("");
    setResultados([]);
  };
  const etiquetas = useMemo(() => items.flatMap((i) => Array.from({ length: i.copias }, () => i.prod)), [items]);

  return (
    <div className="min-h-screen bg-neutral-100 p-4 print:bg-white print:p-0">
      <style>{`@media print { @page { margin: 4mm } }`}</style>
      <div className="mx-auto max-w-4xl space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/inventario/productos" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="size-4" /> Productos</Link>
            <h1 className="page-title">Etiquetas con código de barras</h1>
            <p className="text-sm text-muted-foreground">Elige los productos y cuántas etiquetas de cada uno. Usa el código de barras del producto, o su SKU.</p>
          </div>
          <Button onClick={() => (etiquetas.length ? window.print() : toast.error("Agrega al menos un producto"))}><Printer /> Imprimir {etiquetas.length > 0 && `(${etiquetas.length})`}</Button>
        </div>

        <div className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto por nombre, SKU o código…" aria-label="Buscar producto" />
            {resultados.length > 0 && (
              <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-popover shadow-lg">
                {resultados.map((p) => (
                  <li key={p.id}><button type="button" onClick={() => agregar(p)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-secondary"><span className="truncate">{p.nombre}</span><Plus className="size-4 shrink-0 text-primary" /></button></li>
                ))}
              </ul>
            )}
          </div>
          <select value={tamano} onChange={(e) => setTamano(e.target.value)} aria-label="Tamaño de la etiqueta" className="h-10 rounded-md border bg-background px-2 text-sm">
            {TAMANOS.map((x) => <option key={x.id} value={x.id}>{x.etiqueta}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={conPrecio} onChange={(e) => setConPrecio(e.target.checked)} /> Mostrar precio</label>
        </div>

        {items.length > 0 && (
          <ul className="divide-y rounded-2xl border bg-card">
            {items.map((i) => (
              <li key={i.prod.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                <span className="flex-1 truncate font-medium">{i.prod.nombre}<span className="ml-2 text-xs text-muted-foreground">{codigoDe(i.prod)}</span></span>
                <label className="flex items-center gap-2">Etiquetas
                  <Input type="number" min={1} max={500} value={i.copias} onChange={(e) => setItems((xs) => xs.map((x) => (x.prod.id === i.prod.id ? { ...x, copias: Math.min(Math.max(Math.floor(Number(e.target.value)) || 1, 1), 500) } : x)))} className="h-8 w-20 text-right" />
                </label>
                <button type="button" onClick={() => setItems((xs) => xs.filter((x) => x.prod.id !== i.prod.id))} aria-label={`Quitar ${i.prod.nombre}`} className="text-muted-foreground hover:text-destructive"><X className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">Vista previa de las etiquetas (se imprimen tal cual, sin esta barra):</p>
      </div>

      <div className="mx-auto mt-2 flex max-w-4xl flex-wrap gap-2 print:max-w-none print:gap-0">
        {etiquetas.map((p, n) => (
          <div key={n} style={{ width: `${t.w}mm`, height: `${t.h}mm` }} className="flex break-inside-avoid flex-col justify-between overflow-hidden border border-dashed border-neutral-300 bg-white p-[1.5mm] text-black print:border-0">
            <p className="line-clamp-2 text-[8pt] font-bold leading-tight">{p.nombre}</p>
            <div className="min-h-0 flex-1 py-[0.5mm]" dangerouslySetInnerHTML={{ __html: svgCode128(codigoDe(p)) }} />
            <div className="flex items-end justify-between text-[7pt] leading-none"><span className="font-mono">{codigoDe(p)}</span>{conPrecio && <b className="text-[10pt]">{formatCOP(p.precioVenta)}</b>}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
