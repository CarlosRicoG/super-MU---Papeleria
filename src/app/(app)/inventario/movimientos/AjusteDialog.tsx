"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { llamarApi } from "@/lib/cliente";
import { cn } from "@/lib/utils";
import { ETIQUETA_MOTIVO, MOTIVOS_MANUALES } from "@/modules/inventario/schema";

type Prod = { id: number; nombre: string; sku: string | null; stockActual: number; unidad: string };

export function AjusteDialog({
  productoInicial, onCerrar, onRegistrado,
}: {
  productoInicial: { id: number; nombre: string } | null;
  onCerrar: () => void;
  onRegistrado: () => void;
}) {
  const [producto, setProducto] = useState<Prod | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<Prod[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [modo, setModo] = useState<"movimiento" | "conteo">("movimiento");
  const [tipo, setTipo] = useState<"ENTRADA" | "SALIDA">("SALIDA");
  const [motivo, setMotivo] = useState("DANADO");
  const [cantidad, setCantidad] = useState("");
  const [contado, setContado] = useState("");
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Si se abre desde un producto, cargar su stock actual.
  useEffect(() => {
    if (!productoInicial) return;
    llamarApi(`/api/products/${productoInicial.id}`)
      .then((r) => r.json())
      .then(({ product }) => product && setProducto(product))
      .catch(() => {});
  }, [productoInicial]);

  useEffect(() => {
    if (producto || busqueda.trim().length < 2) {
      setResultados([]);
      return;
    }
    const t = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await llamarApi(`/api/products?q=${encodeURIComponent(busqueda.trim())}&pageSize=6&estado=todos`);
        if (res.ok) setResultados((await res.json()).items);
      } finally {
        setBuscando(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [busqueda, producto]);

  const cambiarTipo = (t: "ENTRADA" | "SALIDA") => {
    setTipo(t);
    setMotivo(MOTIVOS_MANUALES[t][0] === "AJUSTE_POSITIVO" ? "AJUSTE_POSITIVO" : "DANADO");
  };

  const n = Number(cantidad);
  const c = Number(contado);
  const nuevoStock =
    !producto ? null : modo === "conteo" ? (contado === "" ? null : c) : cantidad === "" ? null : producto.stockActual + (tipo === "ENTRADA" ? n : -n);
  const diferencia = producto && modo === "conteo" && contado !== "" ? c - producto.stockActual : null;
  const insuficiente = modo === "movimiento" && nuevoStock !== null && nuevoStock < 0;

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (!producto) return;
    setGuardando(true);
    try {
      const body = modo === "conteo"
        ? { productId: producto.id, stockContado: c, observacion }
        : { productId: producto.id, tipo, motivo, cantidad: n, observacion };
      const res = await llamarApi("/api/inventory/adjust", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo registrar el ajuste");
        return;
      }
      toast.success(`Stock de ${producto.nombre}: ${data.stockAnterior} → ${data.stockNuevo}`);
      onRegistrado();
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  const listo = producto && observacion.trim().length >= 3 && (modo === "conteo" ? contado !== "" && diferencia !== 0 : cantidad !== "" && n > 0 && !insuficiente);

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-xl">
        <form onSubmit={registrar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Registrar ajuste de inventario</DialogTitle>
            <DialogDescription>El stock nunca se edita a mano: cada cambio queda como un movimiento con su motivo.</DialogDescription>
          </DialogHeader>

          {!producto ? (
            <div className="space-y-2">
              <Label htmlFor="aj-buscar">Producto</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="aj-buscar" autoFocus value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Escribe nombre, SKU o código de barras…" className="pl-9" />
                {buscando && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
              </div>
              {resultados.length > 0 && (
                <ul className="divide-y overflow-hidden rounded-xl border">
                  {resultados.map((r) => (
                    <li key={r.id}>
                      <button type="button" onClick={() => setProducto(r)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-secondary">
                        <span className="truncate">{r.nombre}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{r.stockActual} {r.unidad}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary p-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{producto.nombre}</p>
                <p className="text-xs text-muted-foreground">Stock actual: <b className="text-foreground">{producto.stockActual} {producto.unidad}</b></p>
              </div>
              {!productoInicial && <Button type="button" variant="ghost" size="sm" onClick={() => { setProducto(null); setBusqueda(""); }}>Cambiar</Button>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
            {([["movimiento", "Entrada / salida"], ["conteo", "Conteo físico"]] as const).map(([k, t]) => (
              <button key={k} type="button" onClick={() => setModo(k)} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition-colors", modo === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {t}
              </button>
            ))}
          </div>

          {modo === "movimiento" ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={tipo} onValueChange={(v) => cambiarTipo(v as "ENTRADA" | "SALIDA")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SALIDA">Salida (−)</SelectItem>
                    <SelectItem value="ENTRADA">Entrada (+)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Motivo</Label>
                <Select value={motivo} onValueChange={setMotivo}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MOTIVOS_MANUALES[tipo].map((m) => <SelectItem key={m} value={m}>{ETIQUETA_MOTIVO[m]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="aj-cant">Cantidad</Label>
                <Input id="aj-cant" type="number" min={1} step={1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="aj-contado">¿Cuántas unidades contaste?</Label>
              <Input id="aj-contado" type="number" min={0} step={1} value={contado} onChange={(e) => setContado(e.target.value)} placeholder="Cantidad real en el estante" />
            </div>
          )}

          {producto && nuevoStock !== null && (
            <p className={cn("rounded-xl px-3 py-2 text-sm", insuficiente ? "bg-coral/20 text-destructive" : diferencia === 0 ? "bg-muted text-muted-foreground" : "bg-mint/20 text-success")}>
              {insuficiente
                ? `No hay suficiente stock: solo hay ${producto.stockActual}.`
                : diferencia === 0
                  ? "El conteo coincide con el stock: no hay nada que ajustar."
                  : `El stock pasará de ${producto.stockActual} a ${nuevoStock} ${producto.unidad}${diferencia ? ` (${diferencia > 0 ? "+" : ""}${diferencia})` : ""}.`}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="aj-obs">Observación (obligatoria)</Label>
            <Input id="aj-obs" value={observacion} onChange={(e) => setObservacion(e.target.value)} placeholder="Ej.: se mojaron con la lluvia, conteo de fin de mes…" maxLength={300} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={!listo || guardando}>{guardando ? "Registrando…" : "Registrar ajuste"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
