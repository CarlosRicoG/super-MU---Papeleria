"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight, Banknote, CheckCircle2, CreditCard, HandCoins, Loader2, LockKeyhole, Minus, PackageSearch, Percent, Plus, Printer,
  ScanBarcode, ShoppingCart, Smartphone, Trash2, Wallet, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { AvatarProducto } from "@/components/comunes/AvatarProducto";
import { Confeti } from "@/components/comunes/Confeti";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { llamarApi } from "@/lib/cliente";
import { ETIQUETA_METODO, METODOS_VENTA } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { calcularPromos, type Promo } from "@/lib/promos";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { SelectorCliente, type ClienteElegido } from "./SelectorCliente";

type Prod = { id: number; categoryId: number; nombre: string; sku: string | null; precioVenta: number; stockActual: number; stockMinimo: number; unidad: string };
type Linea = { productId: number; categoryId?: number; nombre: string; precio: number; stock: number; unidad: string; cantidad: number };
type CajaActual = { session: { id: number; abiertaEn: string } | null; resumen: { efectivoEsperado: number } | null };
type PagoDiv = { metodo: string; valor: string };
type VentaOk = { id: number; nro: number; total: number; cambio: number | null };

const ICONO_METODO: Record<string, LucideIcon> = {
  EFECTIVO: Banknote, NEQUI: Smartphone, DAVIPLATA: Smartphone, TARJETA: CreditCard, TRANSFERENCIA: ArrowLeftRight, OTRO: Wallet, FIADO: HandCoins,
};
const CLAVE_CARRITO = "mu_carrito_pos";
const BILLETES = [2_000, 5_000, 10_000, 20_000, 50_000, 100_000];

export function PuntoDeVenta() {
  const caja = useLista<CajaActual>("/api/cash/current");
  const promosVigentes = useLista<{ promos: Promo[] }>("/api/promotions?vigentes=1");
  const populares = useLista<{ products: Prod[] }>("/api/products/popular?limit=24");
  const respaldo = useLista<{ items: Prod[] }>(populares.datos && populares.datos.products.length === 0 ? "/api/products?tipo=VENTA&pageSize=24&orden=stock&dir=desc" : null);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<Prod[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [ultimo, setUltimo] = useState<number | null>(null);
  const [descuento, setDescuento] = useState("");
  const [dividir, setDividir] = useState(false);
  const [metodo, setMetodo] = useState<string>("EFECTIVO");
  const [recibido, setRecibido] = useState("");
  const [pagosDiv, setPagosDiv] = useState<PagoDiv[]>([{ metodo: "EFECTIVO", valor: "" }, { metodo: "NEQUI", valor: "" }]);
  const [cliente, setCliente] = useState<ClienteElegido | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const [ok, setOk] = useState<VentaOk | null>(null);
  const [montoInicial, setMontoInicial] = useState("");
  const [abriendo, setAbriendo] = useState(false);
  const buscador = useRef<HTMLInputElement>(null);
  const claveCobro = useRef<string>(crypto.randomUUID()); // misma clave en reintentos; se renueva al cobrar con éxito
  const cobrandoRef = useRef(false);
  const nuevaVentaRef = useRef<HTMLButtonElement>(null); // recibe el foco al registrar una venta: Enter sigue con la próxima
  const carritoRestaurado = useRef(false);
  const cotizacionId = useRef<number | null>(null); // si el carrito viene de una cotización, la venta la marca como convertida

  const subtotal = lineas.reduce((s, l) => s + l.precio * l.cantidad, 0);
  // Promociones automáticas: el servidor las recalcula igual, esto es la vista previa.
  const promo = calcularPromos(
    promosVigentes.datos?.promos ?? [],
    lineas.map((l) => ({ productId: l.productId, categoryId: l.categoryId ?? -1, cantidad: l.cantidad, precio: l.precio })),
  );
  const desc = Math.min(Math.max(Number(descuento) || 0, 0), subtotal - promo.total);
  const total = subtotal - promo.total - desc;
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0);

  // Si el carrito cambia después de un intento fallido, es otra venta: clave nueva.
  useEffect(() => {
    claveCobro.current = crypto.randomUUID();
  }, [lineas, descuento, dividir, metodo, pagosDiv, cliente]);

  // El carrito sobrevive a recargas y a una sesión vencida (se guarda en este navegador).
  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO) ?? "null");
      if (Array.isArray(guardado) && guardado.length) {
        setLineas(guardado);
        toast.info("Recuperé la venta que tenías en curso");
      }
    } catch {}
    carritoRestaurado.current = true;
  }, []);
  // Venir de "Vender" en una cotización: carga sus productos con el precio y el stock de hoy.
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("cotizacion"));
    if (!Number.isInteger(id) || id <= 0) return;
    llamarApi(`/api/quotes/${id}?paraVender=1`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return void toast.error(data.error ?? "No se pudo cargar la cotización");
        const q = data.quote as { id: number; nro: number; cliente: string; items: (Prod & { cantidadCotizada: number })[]; omitidos: string[]; vencida: boolean };
        cotizacionId.current = q.id;
        const sinStock = q.items.filter((p) => p.stockActual < p.cantidadCotizada);
        setLineas(q.items.filter((p) => p.stockActual > 0).map((p) => ({ productId: p.id, categoryId: p.categoryId, nombre: p.nombre, precio: p.precioVenta, stock: p.stockActual, unidad: p.unidad, cantidad: Math.min(p.cantidadCotizada, p.stockActual) })));
        toast.success(`Cotización #${q.nro} (${q.cliente}) cargada`);
        if (q.vencida) toast.warning("Esta cotización ya venció: se usan los precios de hoy");
        if (q.omitidos.length) toast.warning(`Ya no se pueden vender: ${q.omitidos.join(", ")}`);
        if (sinStock.length) toast.warning(`Stock insuficiente, se ajustó la cantidad de: ${sinStock.map((p) => p.nombre).join(", ")}`);
      })
      .catch(() => toast.error("No hay conexión con el servidor"));
  }, []);
  useEffect(() => {
    if (!carritoRestaurado.current) return;
    try {
      if (lineas.length) localStorage.setItem(CLAVE_CARRITO, JSON.stringify(lineas));
      else localStorage.removeItem(CLAVE_CARRITO);
    } catch {}
  }, [lineas]);

  const sumaDiv = pagosDiv.reduce((s, p) => s + (Number(p.valor) || 0), 0);
  const restante = total - sumaDiv;
  const recibidoN = Number(recibido) || 0;
  // En pago dividido, lo que se pasa del total se devuelve como cambio, siempre que alcance con el efectivo entregado.
  const efectivoDiv = pagosDiv.reduce((s, p) => s + (p.metodo === "EFECTIVO" ? Number(p.valor) || 0 : 0), 0);
  const cambioDiv = dividir && restante < 0 && -restante <= efectivoDiv ? -restante : 0;
  const cambio = dividir ? (cambioDiv > 0 ? cambioDiv : null) : metodo === "EFECTIVO" && recibidoN > total ? recibidoN - total : null;
  const pagoValido = total > 0 && (dividir ? (restante === 0 || cambioDiv > 0) && pagosDiv.every((p) => (Number(p.valor) || 0) >= 0) && sumaDiv > 0 : metodo !== "EFECTIVO" || recibido === "" || recibidoN >= total);
  const usaFiado = dividir ? pagosDiv.some((p) => p.metodo === "FIADO" && Number(p.valor) > 0) : metodo === "FIADO";
  const fiadoRepetido = dividir && pagosDiv.filter((p) => p.metodo === "FIADO").length > 1;
  const puedeCobrar = lineas.length > 0 && pagoValido && !cobrando && caja.datos?.session != null && (!usaFiado || cliente !== null) && !fiadoRepetido;

  // ---------- búsqueda ----------
  useEffect(() => {
    const q = busqueda.trim();
    if (q.length < 2) return void setResultados(null);
    let vigente = true;
    const t = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await llamarApi(`/api/products?q=${encodeURIComponent(q)}&tipo=VENTA&pageSize=18`);
        if (res.ok) {
          const { items } = await res.json();
          if (vigente) setResultados(items);
        }
      } finally {
        if (vigente) setBuscando(false);
      }
    }, 200);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [busqueda]);

  const agregar = useCallback((p: Prod) => {
    if (p.stockActual <= 0) return void toast.error(`"${p.nombre}" está agotado`);
    setLineas((ls) => {
      const ya = ls.find((l) => l.productId === p.id);
      if (ya) {
        if (ya.cantidad >= p.stockActual) {
          toast.warning(`Solo hay ${p.stockActual} de "${p.nombre}"`);
          return ls;
        }
        return ls.map((l) => (l.productId === p.id ? { ...l, cantidad: l.cantidad + 1 } : l));
      }
      return [...ls, { productId: p.id, categoryId: p.categoryId, nombre: p.nombre, precio: p.precioVenta, stock: p.stockActual, unidad: p.unidad, cantidad: 1 }];
    });
    setUltimo(p.id);
    setTimeout(() => setUltimo((u) => (u === p.id ? null : u)), 900);
  }, []);

  async function enter() {
    const codigo = busqueda.trim();
    if (!codigo) return;
    const res = await llamarApi(`/api/products/lookup?code=${encodeURIComponent(codigo)}`);
    if (res.ok) {
      agregar((await res.json()).product);
      setBusqueda("");
      setResultados(null);
    } else if (resultados?.length === 1) {
      agregar(resultados[0]);
      setBusqueda("");
      setResultados(null);
    } else {
      toast.error(resultados && resultados.length > 1 ? "Elige uno de los productos de la lista" : `No encontré "${codigo}"`);
    }
  }

  // ---------- carrito ----------
  const cambiarCantidad = (id: number, n: number) =>
    setLineas((ls) => ls.map((l) => (l.productId === id ? { ...l, cantidad: Math.min(Math.max(Math.floor(n) || 1, 1), l.stock) } : l)));
  const quitar = (id: number) => setLineas((ls) => ls.filter((l) => l.productId !== id));

  const limpiar = useCallback(() => {
    setLineas([]);
    setDescuento("");
    setRecibido("");
    setDividir(false);
    setMetodo("EFECTIVO");
    setCliente(null);
    setPagosDiv([{ metodo: "EFECTIVO", valor: "" }, { metodo: "NEQUI", valor: "" }]);
    setBusqueda("");
    setResultados(null);
    setTimeout(() => buscador.current?.focus(), 50);
  }, []);

  // ---------- cobrar ----------
  const cobrar = useCallback(async () => {
    if (!puedeCobrar || cobrandoRef.current) return;
    cobrandoRef.current = true;
    setCobrando(true);
    try {
      let pagos = dividir
        ? pagosDiv.filter((p) => Number(p.valor) > 0).map((p) => ({ metodo: p.metodo, valor: Number(p.valor) }))
        : [{ metodo, valor: total }];
      if (dividir && cambioDiv > 0) {
        // Se registra lo que realmente queda en caja: el efectivo entregado menos el cambio.
        let porDescontar = cambioDiv;
        pagos = pagos.reverse().map((p) => {
          if (p.metodo !== "EFECTIVO" || porDescontar === 0) return p;
          const quita = Math.min(p.valor, porDescontar);
          porDescontar -= quita;
          return { ...p, valor: p.valor - quita };
        }).filter((p) => p.valor > 0).reverse();
      }
      const res = await llamarApi("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lineas.map((l) => ({ productId: l.productId, cantidad: l.cantidad })), descuento: desc, pagos, clave: claveCobro.current, ...(cliente ? { customerId: cliente.id } : {}), ...(cotizacionId.current ? { cotizacionId: cotizacionId.current } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo registrar la venta");
      setOk({ id: data.sale.id, nro: data.sale.nro, total: data.sale.total, cambio });
      claveCobro.current = crypto.randomUUID();
      cotizacionId.current = null;
      limpiar();
      caja.recargar();
      populares.recargar();
    } finally {
      cobrandoRef.current = false;
      setCobrando(false);
    }
  }, [puedeCobrar, dividir, pagosDiv, metodo, total, lineas, desc, cambio, cambioDiv, cliente, limpiar, caja, populares]);

  // ---------- atajos: F2 buscar, F9 cobrar, Esc limpiar búsqueda ----------
  const imprimirRef = useRef<(() => void) | null>(null);
  imprimirRef.current = ok ? () => window.open(`/ticket/${ok.id}?auto=1`, "_blank", "width=420,height=640") : null;
  const cobrarRef = useRef(cobrar);
  cobrarRef.current = cobrar;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") { e.preventDefault(); buscador.current?.focus(); buscador.current?.select(); }
      else if (e.key === "F9") { e.preventDefault(); void cobrarRef.current(); }
      else if ((e.key === "p" || e.key === "P") && !e.ctrlKey && !e.metaKey && imprimirRef.current) { e.preventDefault(); imprimirRef.current(); }
      else if (e.key === "Escape" && document.activeElement === buscador.current) { setBusqueda(""); setResultados(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function abrirCaja(e: React.FormEvent) {
    e.preventDefault();
    setAbriendo(true);
    try {
      const res = await llamarApi("/api/cash/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ montoInicial: Number(montoInicial || 0) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo abrir la caja");
      toast.success("Caja abierta. ¡A vender!");
      caja.recargar();
      setTimeout(() => buscador.current?.focus(), 100);
    } finally {
      setAbriendo(false);
    }
  }

  if (!caja.datos) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="size-8 animate-spin text-primary" /></div>;

  // ---------- caja cerrada ----------
  if (!caja.datos.session) {
    return (
      <div className="mx-auto max-w-md pt-6">
        <Card className="overflow-hidden rounded-3xl">
          <div className="relative isolate overflow-hidden bg-brand p-6 text-white"><div className="absolute -right-8 -top-8 -z-10 size-32 animate-blob bg-accent/30 blur-2xl" />
            <LockKeyhole className="size-9 text-accent" />
            <h1 className="mt-3 text-2xl font-bold">Abre la caja para vender</h1>
            <p className="mt-1 text-sm text-white/80">Cada venta queda ligada al turno de caja. Cuéntale al sistema con cuánto efectivo empiezas.</p>
          </div>
          <CardContent className="p-6">
            <form onSubmit={abrirCaja} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pv-monto">Efectivo inicial en el cajón</Label>
                <Input id="pv-monto" type="number" min={0} step={1} autoFocus value={montoInicial} onChange={(e) => setMontoInicial(e.target.value)} placeholder="0" className="h-12 text-lg" />
              </div>
              <Button type="submit" disabled={abriendo} variant="accent" size="lg" className="h-12 w-full font-bold">
                {abriendo && <Loader2 className="animate-spin" />} Abrir caja y empezar
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  const catalogo: Prod[] = resultados ?? populares.datos?.products ?? respaldo.datos?.items ?? [];
  const titulo = resultados ? (resultados.length ? `${resultados.length} resultados` : "Sin resultados") : populares.datos?.products.length ? "Los más vendidos" : "Productos";

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_26rem]">
      {/* ---------- izquierda: búsqueda y productos ---------- */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Nueva venta</h1>
            <p className="text-xs text-muted-foreground">Caja abierta · efectivo esperado {formatCOP(caja.datos.resumen?.efectivoEsperado ?? 0)}</p>
          </div>
          <p className="hidden text-xs text-muted-foreground sm:block"><kbd className="tecla">F2</kbd> buscar · <kbd className="tecla">F9</kbd> cobrar</p>
        </div>

        <div className="relative">
          <ScanBarcode className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary" />
          <Input
            ref={buscador}
            autoFocus
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void enter(); } }}
            placeholder="Escanea o busca un producto…"
            className="h-14 rounded-2xl border-2 bg-card pl-12 pr-12 text-base shadow-sm focus-visible:border-primary"
            aria-label="Buscar producto o escanear código"
          />
          {buscando && <Loader2 className="absolute right-4 top-1/2 size-5 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </div>

        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold">{titulo}</h2>
          {resultados && <button type="button" className="text-sm text-primary hover:underline" onClick={() => { setBusqueda(""); setResultados(null); }}>Ver más vendidos</button>}
        </div>

        {catalogo.length === 0 ? (
          <div className="grid place-items-center gap-2 rounded-2xl border-2 border-dashed py-16 text-center text-muted-foreground">
            <PackageSearch className="size-9" />
            <p className="text-sm">{resultados ? "Ningún producto coincide con esa búsqueda." : "Todavía no hay productos para vender."}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
            {catalogo.map((p) => {
              const agotado = p.stockActual <= 0;
              const bajo = !agotado && p.stockActual <= p.stockMinimo;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={agotado}
                  onClick={() => { agregar(p); buscador.current?.focus(); }}
                  className={cn(
                    "group relative flex min-h-28 flex-col justify-between overflow-hidden rounded-2xl border bg-card p-3.5 text-left shadow-soft transition-all duration-300",
                    agotado ? "cursor-not-allowed opacity-50" : "hover:-translate-y-1 hover:border-primary/60 hover:shadow-lift active:scale-[0.97] before:absolute before:inset-x-0 before:top-0 before:h-1 before:origin-left before:scale-x-0 before:bg-brand before:transition-transform before:duration-300 hover:before:scale-x-100",
                  )}
                >
                  <span className="flex items-start gap-2.5"><AvatarProducto nombre={p.nombre} /><span className="line-clamp-2 pt-0.5 text-sm font-medium leading-snug">{p.nombre}</span></span>
                  <span className="mt-2 flex items-end justify-between gap-2">
                    <span className="font-display text-lg font-bold text-primary">{formatCOP(p.precioVenta)}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", agotado ? "tone-danger" : bajo ? "tone-warning" : "bg-muted text-muted-foreground")}>
                      {agotado ? "Agotado" : `${p.stockActual} ${p.unidad}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ---------- derecha: carrito y cobro ---------- */}
      <Card variant="raised" className="flex flex-col rounded-3xl lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)]">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold"><ShoppingCart className="size-5 text-primary" /> Venta actual</h2>
          {lineas.length > 0 && <button type="button" className="text-sm text-muted-foreground hover:text-destructive" onClick={limpiar}>Vaciar</button>}
        </div>

        <div className="min-h-32 flex-1 overflow-y-auto">
          {lineas.length === 0 ? (
            <div className="grid h-full min-h-40 place-items-center px-6 text-center text-sm text-muted-foreground">
              <div><ScanBarcode className="mx-auto mb-2 size-8 opacity-50" />Escanea o busca un producto para empezar.</div>
            </div>
          ) : (
            <ul className="divide-y">
              {lineas.map((l) => (
                <li key={l.productId} className={cn("flex items-center gap-2 px-4 py-2.5 transition-colors", ultimo === l.productId && "bg-accent/25")}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{l.nombre}</p>
                    <p className="text-xs text-muted-foreground">{formatCOP(l.precio)} c/u</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="outline" size="icon" className="size-7" onClick={() => (l.cantidad <= 1 ? quitar(l.productId) : cambiarCantidad(l.productId, l.cantidad - 1))} aria-label={`Quitar una unidad de ${l.nombre}`}><Minus className="size-3.5" /></Button>
                    <CantidadInput linea={l} onCambiar={(n) => cambiarCantidad(l.productId, n)} />
                    <Button type="button" variant="outline" size="icon" className="size-7" disabled={l.cantidad >= l.stock} onClick={() => cambiarCantidad(l.productId, l.cantidad + 1)} aria-label={`Agregar una unidad de ${l.nombre}`}><Plus className="size-3.5" /></Button>
                  </div>
                  <b className="w-20 text-right text-sm">{formatCOP(l.precio * l.cantidad)}</b>
                  <button type="button" onClick={() => quitar(l.productId)} className="text-muted-foreground hover:text-destructive" aria-label={`Eliminar ${l.nombre}`}><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4 border-t p-4">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal · {unidades} {unidades === 1 ? "unidad" : "unidades"}</span><span>{formatCOP(subtotal)}</span></div>
            {promo.aplicadas.map((a) => (
              <div key={a.productId} className="flex justify-between text-success"><span className="truncate">{a.nombre}</span><span>-{formatCOP(a.descuento)}</span></div>
            ))}
            <div className="flex items-center justify-between gap-3 text-muted-foreground">
              <span className="flex items-center gap-1.5"><Percent className="size-3.5" /> Descuento</span>
              <div className="flex items-center gap-1.5">
                {[5, 10].map((p) => (
                  <button key={p} type="button" disabled={subtotal === 0} onClick={() => setDescuento(String(Math.round((subtotal * p) / 100 / 100) * 100))} className="rounded-md border px-1.5 py-0.5 text-xs hover:bg-secondary disabled:opacity-40">{p}%</button>
                ))}
                <Input type="number" min={0} max={subtotal - promo.total} step={100} value={descuento} onChange={(e) => setDescuento(e.target.value)} placeholder="0" aria-label="Descuento en pesos" className="h-8 w-24 text-right" />
              </div>
            </div>
            {Number(descuento) > subtotal - promo.total && subtotal > 0 && <p className="text-right text-xs text-warning">El descuento se limitó a {formatCOP(subtotal - promo.total)}.</p>}
            <div className="flex items-baseline justify-between pt-1">
              <span className="font-bold">Total</span>
              <span className="font-display text-3xl font-bold text-gradient tabular-nums">{formatCOP(total)}</span>
            </div>
          </div>

          <SelectorCliente valor={cliente} onCambio={setCliente} obligatorio={usaFiado} />

          {/* ---- forma de pago ---- */}
          {!dividir ? (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                {METODOS_VENTA.map((m) => {
                  const Icono = ICONO_METODO[m];
                  return (
                    <button key={m} type="button" onClick={() => setMetodo(m)} className={cn("flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2 text-xs font-medium transition-colors", metodo === m ? "border-primary bg-secondary text-primary" : "border-transparent bg-muted text-muted-foreground hover:bg-secondary")}>
                      <Icono className="size-5" />{ETIQUETA_METODO[m]}
                    </button>
                  );
                })}
              </div>
              {metodo === "EFECTIVO" && total > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setRecibido(String(total))} className="rounded-lg border px-2.5 py-1 text-xs font-semibold hover:bg-secondary">Exacto</button>
                    {BILLETES.filter((b) => b >= total).slice(0, 3).map((b) => (
                      <button key={b} type="button" onClick={() => setRecibido(String(b))} className="rounded-lg border px-2.5 py-1 text-xs font-semibold hover:bg-secondary">{formatCOP(b)}</button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    <Input type="number" min={0} step={100} value={recibido} onChange={(e) => setRecibido(e.target.value)} placeholder="Efectivo recibido" aria-label="Efectivo recibido" className="h-10 flex-1" />
                    <div className={cn("min-w-24 text-right", cambio !== null ? "text-success" : recibido !== "" && recibidoN < total ? "text-destructive" : "text-muted-foreground")}>
                      <p className="text-[11px]">{recibido !== "" && recibidoN < total ? "Falta" : "Cambio"}</p>
                      <p className="font-display text-xl font-bold">{recibido !== "" && recibidoN < total ? formatCOP(total - recibidoN) : formatCOP(cambio ?? 0)}</p>
                    </div>
                  </div>
                </div>
              )}
              <button type="button" onClick={() => { setDividir(true); setPagosDiv([{ metodo: "EFECTIVO", valor: "" }, { metodo: "NEQUI", valor: "" }]); }} className="text-xs font-medium text-primary hover:underline">Dividir el pago en varios métodos</button>
            </div>
          ) : (
            <div className="space-y-2">
              {pagosDiv.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select
                    value={p.metodo}
                    onChange={(e) => setPagosDiv((ps) => ps.map((x, j) => (j === i ? { ...x, metodo: e.target.value } : x)))}
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                    aria-label={`Método del pago ${i + 1}`}
                  >
                    {METODOS_VENTA.map((m) => <option key={m} value={m}>{ETIQUETA_METODO[m]}</option>)}
                  </select>
                  <Input type="number" min={0} step={100} value={p.valor} onChange={(e) => setPagosDiv((ps) => ps.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)))} placeholder="0" aria-label={`Valor del pago ${i + 1}`} className="h-9 flex-1 text-right" />
                  <button type="button" disabled={restante <= 0 && !p.valor} onClick={() => setPagosDiv((ps) => ps.map((x, j) => (j === i ? { ...x, valor: String(Math.max((Number(x.valor) || 0) + restante, 0)) } : x)))} className="rounded-md border px-2 py-1 text-xs hover:bg-secondary" title="Poner lo que falta">Resto</button>
                  {pagosDiv.length > 2 && <button type="button" onClick={() => setPagosDiv((ps) => ps.filter((_, j) => j !== i))} aria-label="Quitar este pago" className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>}
                </div>
              ))}
              <div className="flex items-center justify-between text-xs">
                <button type="button" onClick={() => setDividir(false)} className="font-medium text-primary hover:underline">Volver a un solo método</button>
                {pagosDiv.length < 4 && <button type="button" onClick={() => setPagosDiv((ps) => [...ps, { metodo: "TARJETA", valor: "" }])} className="font-medium text-primary hover:underline">+ Agregar método</button>}
              </div>
              <p className={cn("rounded-lg px-3 py-1.5 text-center text-sm font-medium", restante === 0 || cambioDiv > 0 ? "tone-success" : "tone-warning")}>
                {restante === 0 ? "El pago cuadra con el total" : restante > 0 ? `Falta por asignar ${formatCOP(restante)}` : cambioDiv > 0 ? `Cambio a entregar ${formatCOP(cambioDiv)}` : `Te pasaste por ${formatCOP(-restante)} (más que el efectivo entregado)`}
              </p>
            </div>
          )}

          <Button onClick={cobrar} disabled={!puedeCobrar} variant="accent" size="lg" className={cn("h-14 w-full rounded-2xl text-lg font-bold disabled:opacity-50", puedeCobrar && !cobrando && "animate-pulse-ring")}>
            {cobrando ? <Loader2 className="animate-spin" /> : null}
            {cobrando ? "Cobrando…" : `Cobrar ${formatCOP(total)}`}
            {!cobrando && <kbd className="tecla ml-2 hidden border-white/30 bg-white/15 text-inherit sm:inline-flex">F9</kbd>}
          </Button>
        </div>
      </Card>

      {/* ---------- venta registrada ---------- */}
      {ok && (
        <Dialog open onOpenChange={(a) => { if (!a) { setOk(null); setTimeout(() => buscador.current?.focus(), 50); } }}>
          <DialogContent className="rounded-3xl text-center sm:max-w-sm" onOpenAutoFocus={(e) => { e.preventDefault(); nuevaVentaRef.current?.focus(); }}>
            <Confeti />
            <DialogHeader className="items-center">
              <div className="grid size-16 place-items-center rounded-full tone-success"><CheckCircle2 className="size-9" /></div>
              <DialogTitle className="text-2xl">¡Venta #{ok.nro} registrada!</DialogTitle>
              <DialogDescription>Total cobrado <b className="text-foreground">{formatCOP(ok.total)}</b></DialogDescription>
            </DialogHeader>
            {ok.cambio !== null && ok.cambio > 0 && (
              <div className="rounded-2xl bg-accent/30 p-4">
                <p className="text-sm text-warning">Entrega de cambio</p>
                <p className="font-display text-4xl font-bold">{formatCOP(ok.cambio)}</p>
              </div>
            )}
            <div className="grid gap-2">
              <Button ref={nuevaVentaRef} className="h-12 text-base font-bold" onClick={() => { setOk(null); setTimeout(() => buscador.current?.focus(), 50); }}>Nueva venta <kbd className="tecla border-white/30 bg-white/15 text-inherit">Enter</kbd></Button>
              <Button variant="outline" onClick={() => window.open(`/ticket/${ok.id}?auto=1`, "_blank", "width=420,height=640")}><Printer /> Imprimir ticket <kbd className="tecla">P</kbd></Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/** Deja borrar el número mientras se escribe; la cantidad se aplica al soltar o con un valor válido. */
function CantidadInput({ linea, onCambiar }: { linea: Linea; onCambiar: (n: number) => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <input
      type="number" min={1} max={linea.stock} value={texto ?? linea.cantidad}
      onChange={(e) => {
        setTexto(e.target.value);
        if (e.target.value !== "") onCambiar(Number(e.target.value));
      }}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => setTexto(null)}
      aria-label={`Cantidad de ${linea.nombre}`}
      className="h-7 w-11 rounded-md border bg-background text-center text-sm font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
    />
  );
}
