"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PackagePlus, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { llamarApi } from "@/lib/cliente";
import { aFechaIso } from "@/lib/fechas";
import { ETIQUETA_METODO, METODOS_PAGO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";

export type LineaCompra = { productId: number; nombre: string; stockActual: number; unidad: string; precioAnterior: number; cantidad: number; precio: number };
type Prod = { id: number; nombre: string; sku: string | null; stockActual: number; unidad: string; precioCompra: number };
type Modo = "pagada" | "abono" | "credito";

export function NuevaCompra({ proveedorInicial, lineasIniciales }: { proveedorInicial: number | null; lineasIniciales: LineaCompra[] }) {
  const router = useRouter();
  const [proveedores, setProveedores] = useState<{ id: number; nombre: string }[]>([]);
  const [supplierId, setSupplierId] = useState(proveedorInicial ? String(proveedorInicial) : "");
  const [fecha, setFecha] = useState(aFechaIso(new Date()));
  const [factura, setFactura] = useState("");
  const [vencimiento, setVencimiento] = useState("");
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<LineaCompra[]>(lineasIniciales);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<Prod[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [modo, setModo] = useState<Modo>("credito");
  const [metodo, setMetodo] = useState<string>("TRANSFERENCIA");
  const [abono, setAbono] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [sugiriendo, setSugiriendo] = useState(false);

  useEffect(() => {
    llamarApi("/api/suppliers?pageSize=100")
      .then((r) => r.json())
      .then((d) => setProveedores(d.items ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (busqueda.trim().length < 2) return void setResultados([]);
    const t = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await llamarApi(`/api/products?q=${encodeURIComponent(busqueda.trim())}&pageSize=8`);
        if (res.ok) setResultados((await res.json()).items);
      } finally {
        setBuscando(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [busqueda]);

  const agregar = (p: Prod, cantidad = 1) => {
    setLineas((ls) =>
      ls.some((l) => l.productId === p.id)
        ? ls.map((l) => (l.productId === p.id ? { ...l, cantidad: l.cantidad + cantidad } : l))
        : [...ls, { productId: p.id, nombre: p.nombre, stockActual: p.stockActual, unidad: p.unidad, precioAnterior: p.precioCompra, cantidad, precio: p.precioCompra }],
    );
    setBusqueda("");
    setResultados([]);
  };
  const cambiar = (id: number, campo: "cantidad" | "precio", v: string) =>
    setLineas((ls) => ls.map((l) => (l.productId === id ? { ...l, [campo]: v === "" ? 0 : Number(v) } : l)));

  async function agregarSugeridos() {
    if (!supplierId) return void toast.error("Primero elige el proveedor");
    setSugiriendo(true);
    try {
      const res = await llamarApi("/api/inventory/alerts");
      const data = await res.json();
      const grupo = (data.grupos ?? []).find((g: { proveedor: { id: number } | null }) => g.proveedor?.id === Number(supplierId));
      if (!grupo) return void toast.info("Este proveedor no tiene productos por reponer");
      for (const p of grupo.productos as { id: number; nombre: string; sku: string | null; stockActual: number; unidad: string; precioCompra: number; sugerido: number }[]) agregar(p, p.sugerido);
      toast.success(`${grupo.productos.length} productos sugeridos agregados`);
    } finally {
      setSugiriendo(false);
    }
  }

  const total = lineas.reduce((s, l) => s + l.cantidad * l.precio, 0);
  const valorAbono = modo === "pagada" ? total : modo === "abono" ? Number(abono || 0) : 0;
  const valida = supplierId !== "" && lineas.length > 0 && lineas.every((l) => l.cantidad > 0 && l.precio >= 0) && (modo !== "abono" || (valorAbono > 0 && valorAbono <= total));

  async function guardar() {
    setGuardando(true);
    try {
      const res = await llamarApi("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: Number(supplierId), fecha, nroFactura: factura, notas,
          ...(modo !== "pagada" && vencimiento ? { vencimiento } : {}),
          items: lineas.map((l) => ({ productId: l.productId, cantidad: l.cantidad, precioUnitario: l.precio })),
          ...(valorAbono > 0 ? { pago: { valor: valorAbono, metodo } } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo registrar la compra");
      toast.success("Compra registrada: el inventario ya se actualizó");
      router.push("/compras");
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Nueva compra</h1>
        <p className="text-muted-foreground">Al guardarla, la mercancía entra al inventario y el costo de cada producto se actualiza.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="rounded-2xl">
            <CardContent className="grid gap-4 p-5 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-3">
                <Label>Proveedor</Label>
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger><SelectValue placeholder="Elige el proveedor" /></SelectTrigger>
                  <SelectContent>{proveedores.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label htmlFor="nc-fecha">Fecha</Label><Input id="nc-fecha" type="date" max={aFechaIso(new Date())} value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="nc-factura">N° de factura</Label><Input id="nc-factura" value={factura} onChange={(e) => setFactura(e.target.value)} placeholder="Opcional" /></div>
              {modo !== "pagada" && (
                <div className="space-y-2"><Label htmlFor="nc-venc">Vence el</Label><Input id="nc-venc" type="date" min={fecha} value={vencimiento} onChange={(e) => setVencimiento(e.target.value)} /><p className="text-xs text-muted-foreground">Vacío = 30 días</p></div>
              )}
              <div className="space-y-2"><Label htmlFor="nc-notas">Notas</Label><Input id="nc-notas" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" /></div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold">Productos</h3>
                <Button type="button" variant="outline" size="sm" onClick={agregarSugeridos} disabled={sugiriendo}>
                  {sugiriendo ? <Loader2 className="animate-spin" /> : <Sparkles />} Agregar lo que toca reponer
                </Button>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Busca un producto por nombre, SKU o código para agregarlo…" className="pl-9" />
                {buscando && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
                {resultados.length > 0 && (
                  <ul className="absolute inset-x-0 top-full z-20 mt-1 divide-y overflow-hidden rounded-xl border bg-popover shadow-lg">
                    {resultados.map((r) => (
                      <li key={r.id}>
                        <button type="button" onClick={() => agregar(r)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-secondary">
                          <span className="truncate">{r.nombre}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{r.stockActual} {r.unidad} · costo {formatCOP(r.precioCompra)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {lineas.length === 0 ? (
                <div className="grid place-items-center gap-2 rounded-xl border-2 border-dashed py-10 text-center text-muted-foreground">
                  <PackagePlus className="size-8" />
                  <p className="text-sm">Busca productos arriba o usa &quot;Agregar lo que toca reponer&quot;.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {lineas.map((l) => {
                    const cambio = l.precioAnterior > 0 ? Math.round(((l.precio - l.precioAnterior) / l.precioAnterior) * 100) : 0;
                    return (
                      <div key={l.productId} className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border p-3 sm:grid-cols-[1fr_6rem_8rem_7rem_auto]">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{l.nombre}</p>
                          <p className="text-xs text-muted-foreground">Tienes {l.stockActual} {l.unidad}</p>
                        </div>
                        <Input type="number" min={1} step={1} value={l.cantidad || ""} onChange={(e) => cambiar(l.productId, "cantidad", e.target.value)} aria-label={`Cantidad de ${l.nombre}`} className="text-right" />
                        <div>
                          <Input type="number" min={0} step={50} value={l.precio || ""} onChange={(e) => cambiar(l.productId, "precio", e.target.value)} aria-label={`Precio de ${l.nombre}`} className="text-right" />
                          {cambio !== 0 && <p className={cn("mt-0.5 text-right text-[11px]", cambio > 0 ? "text-destructive" : "text-success")}>{cambio > 0 ? "▲" : "▼"} {Math.abs(cambio)}% vs. {formatCOP(l.precioAnterior)}</p>}
                        </div>
                        <b className="hidden text-right sm:block">{formatCOP(l.cantidad * l.precio)}</b>
                        <Button type="button" variant="ghost" size="icon" onClick={() => setLineas((ls) => ls.filter((x) => x.productId !== l.productId))} aria-label={`Quitar ${l.nombre}`}><Trash2 /></Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit rounded-2xl xl:sticky xl:top-24">
          <CardContent className="space-y-5 p-5">
            <div className="rounded-xl bg-gradient-to-br from-primary to-[#7c3aed] p-4 text-white">
              <p className="text-sm text-white/75">Total de la compra</p>
              <p className="font-display text-3xl font-bold text-accent">{formatCOP(total)}</p>
              <p className="text-xs text-white/70">{lineas.length} {lineas.length === 1 ? "producto" : "productos"} · {lineas.reduce((s, l) => s + l.cantidad, 0)} unidades</p>
            </div>

            <div className="space-y-2">
              <Label>¿Cómo se paga?</Label>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-1">
                {([["pagada", "Contado"], ["abono", "Abono"], ["credito", "A crédito"]] as const).map(([k, t]) => (
                  <button key={k} type="button" onClick={() => setModo(k)} className={cn("rounded-lg px-2 py-2 text-sm font-medium transition-colors", modo === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>{t}</button>
                ))}
              </div>
              {modo !== "credito" && (
                <div className="grid gap-3 pt-1">
                  {modo === "abono" && (
                    <div className="space-y-2"><Label htmlFor="nc-abono">Valor del abono</Label><Input id="nc-abono" type="number" min={1} max={total} step={1} value={abono} onChange={(e) => setAbono(e.target.value)} /></div>
                  )}
                  <div className="space-y-2">
                    <Label>Se pagó con</Label>
                    <Select value={metodo} onValueChange={setMetodo}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{METODOS_PAGO.map((m) => <SelectItem key={m} value={m}>{ETIQUETA_METODO[m]}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
              )}
              {modo === "credito" && <p className="text-xs text-muted-foreground">Quedará como deuda con el proveedor hasta que registres abonos.</p>}
              {total > 0 && modo !== "pagada" && <p className="text-xs text-muted-foreground">Quedará debiendo: <b className="text-foreground">{formatCOP(Math.max(total - valorAbono, 0))}</b></p>}
            </div>

            <Button onClick={guardar} disabled={!valida || guardando} className="h-12 w-full bg-accent text-base font-bold text-accent-foreground hover:bg-accent/90">
              {guardando && <Loader2 className="animate-spin" />} Registrar compra
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
