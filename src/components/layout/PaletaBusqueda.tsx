"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Package, Receipt, Search, ShoppingBag, Truck, CornerUpRight, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { llamarApi } from "@/lib/cliente";
import type { SeccionMenu } from "@/lib/menu";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ResultadosBusqueda } from "@/modules/busqueda/service";

type Entrada = { key: string; grupo: string; titulo: string; detalle?: string; href: string; Icon: LucideIcon };

/** Búsqueda global: Ctrl+K (o /) para saltar a una pantalla, un producto, un proveedor, una venta o una compra. */
export function PaletaBusqueda({ secciones, abierta, onCambiar }: { secciones: SeccionMenu[]; abierta: boolean; onCambiar: (a: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<ResultadosBusqueda | null>(null);
  const [activo, setActivo] = useState(0);
  const lista = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!abierta) {
      setQ("");
      setRes(null);
      setActivo(0);
    }
  }, [abierta]);

  useEffect(() => {
    const t = q.trim();
    if (!abierta || t.length < 2) return void setRes(null);
    let vigente = true;
    const id = setTimeout(async () => {
      try {
        const r = await llamarApi(`/api/search?q=${encodeURIComponent(t)}`);
        if (vigente && r.ok) setRes(await r.json());
      } catch {}
    }, 180);
    return () => {
      vigente = false;
      clearTimeout(id);
    };
  }, [q, abierta]);

  const entradas = useMemo<Entrada[]>(() => {
    const t = q.trim().toLowerCase();
    const paginas: Entrada[] = secciones
      .flatMap((s) => s.items.map((i) => ({ key: `p${i.href}`, grupo: "Ir a", titulo: i.label, detalle: s.label === i.label ? undefined : s.label, href: i.href, Icon: CornerUpRight })))
      .filter((p) => !t || `${p.titulo} ${p.detalle ?? ""}`.toLowerCase().includes(t));
    const out: Entrada[] = [];
    for (const p of res?.productos ?? []) out.push({ key: `pr${p.id}`, grupo: "Productos", titulo: p.nombre, detalle: `${formatCOP(p.precioVenta)} · ${p.stockActual} ${p.unidad}${p.sku ? ` · ${p.sku}` : ""}`, href: `/inventario/productos?q=${encodeURIComponent(p.nombre)}`, Icon: Package });
    for (const s of res?.proveedores ?? []) out.push({ key: `pv${s.id}`, grupo: "Proveedores", titulo: s.nombre, detalle: s.empresa ?? undefined, href: `/compras/proveedores?q=${encodeURIComponent(s.nombre)}`, Icon: Truck });
    for (const c of res?.clientes ?? []) out.push({ key: `cl${c.id}`, grupo: "Clientes", titulo: c.nombre, detalle: c.telefono ?? undefined, href: `/ventas/clientes?q=${encodeURIComponent(c.nombre)}`, Icon: UserRound });
    for (const v of res?.ventas ?? []) out.push({ key: `v${v.id}`, grupo: "Ventas", titulo: `Venta #${v.nro}`, detalle: `${formatCOP(v.total)}${v.estado === "ANULADA" ? " · anulada" : ""}`, href: `/ticket/${v.id}`, Icon: Receipt });
    for (const c of res?.compras ?? []) out.push({ key: `c${c.id}`, grupo: "Compras", titulo: `Factura ${c.nroFactura}`, detalle: `${c.supplier.nombre} · ${formatCOP(c.total)}`, href: `/compras?q=${encodeURIComponent(c.nroFactura ?? "")}`, Icon: ShoppingBag });
    return [...out, ...paginas];
  }, [q, res, secciones]);

  useEffect(() => setActivo(0), [entradas.length, q]);
  useEffect(() => {
    lista.current?.querySelector<HTMLElement>(`[data-i="${activo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  function ir(e: Entrada | undefined) {
    if (!e) return;
    onCambiar(false);
    router.push(e.href);
  }

  function teclas(ev: React.KeyboardEvent) {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setActivo((a) => Math.min(a + 1, entradas.length - 1));
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setActivo((a) => Math.max(a - 1, 0));
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      ir(entradas[activo]);
    }
  }

  return (
    <Dialog open={abierta} onOpenChange={onCambiar}>
      <DialogContent showCloseButton={false} className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl" onKeyDown={teclas}>
        <DialogTitle className="sr-only">Búsqueda global</DialogTitle>
        <DialogDescription className="sr-only">Busca productos, proveedores, clientes, ventas, compras o pantallas</DialogDescription>
        <div className="flex items-center gap-3 border-b px-4">
          <Search className="size-5 text-primary" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Busca un producto, proveedor, venta #, factura o pantalla…"
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          <kbd className="tecla">Esc</kbd>
        </div>
        <ul ref={lista} className="max-h-[22rem] overflow-y-auto p-2">
          {entradas.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">Sin resultados para “{q}”.</li>}
          {entradas.map((e, i) => (
            <li key={e.key}>
              {(i === 0 || entradas[i - 1].grupo !== e.grupo) && <p className="eyebrow px-3 pb-1.5 pt-4 !text-[10px]">{e.grupo}</p>}
              <button
                type="button"
                data-i={i}
                onMouseMove={() => setActivo(i)}
                onClick={() => ir(e)}
                className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors", i === activo ? "bg-secondary shadow-soft" : "hover:bg-secondary/60")}
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl transition-all duration-200", i === activo ? "scale-105 bg-brand text-primary-foreground shadow-glow" : "bg-card text-primary ring-1 ring-border")}><e.Icon className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.titulo}</span>
                  {e.detalle && <span className="block truncate text-xs text-muted-foreground">{e.detalle}</span>}
                </span>
                {i === activo && <CornerDownLeft className="size-4 text-muted-foreground" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-4 border-t bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span><kbd className="tecla">↑↓</kbd> moverte</span><span><kbd className="tecla">↵</kbd> abrir</span><span><kbd className="tecla">Ctrl K</kbd> abrir/cerrar</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
