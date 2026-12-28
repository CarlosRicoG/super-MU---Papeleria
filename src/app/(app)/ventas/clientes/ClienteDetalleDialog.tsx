"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Loader2, MessageCircle, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { llamarApi } from "@/lib/cliente";
import { enlaceWhatsApp } from "@/lib/contacto";
import { fechaCorta } from "@/lib/fechas";
import { ETIQUETA_METODO, METODOS_PAGO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ClienteDetalle, ClienteFila } from "./tipos";

export function ClienteDetalleDialog({
  id, onCerrar, onEditar, onCambio,
}: {
  id: number;
  onCerrar: () => void;
  onEditar?: (c: ClienteFila) => void;
  onCambio: () => void;
}) {
  const [c, setC] = useState<ClienteDetalle | null>(null);
  const [valor, setValor] = useState("");
  const [metodo, setMetodo] = useState<string>("EFECTIVO");
  const [guardando, setGuardando] = useState(false);
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;

  const cargar = useCallback(async () => {
    try {
      const res = await llamarApi(`/api/customers/${id}`);
      if (!res.ok) throw new Error();
      setC((await res.json()).customer);
    } catch {
      toast.error("No se pudo cargar el cliente");
      cerrarRef.current();
    }
  }, [id]);
  useEffect(() => { void cargar(); }, [cargar]);

  async function abonar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await llamarApi(`/api/customers/${id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ valor: Number(valor), metodo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo registrar el abono");
      toast.success(data.saldo === 0 ? "¡Deuda saldada!" : `Abono registrado. Quedan ${formatCOP(data.saldo)}`);
      setValor("");
      await cargar();
      onCambio();
    } finally {
      setGuardando(false);
    }
  }

  const wa = c && c.saldo > 0
    ? enlaceWhatsApp(c.telefono, `Hola ${c.nombre.split(" ")[0]}, te escribimos de Super MU. Te recordamos que tienes un saldo pendiente de ${formatCOP(c.saldo)}. ¡Gracias!`)
    : null;

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-xl">
        {!c ? (
          <>
            <DialogHeader><DialogTitle>Cliente</DialogTitle><DialogDescription>Cargando…</DialogDescription></DialogHeader>
            <div className="grid place-items-center py-12"><Loader2 className="size-7 animate-spin text-primary" /></div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {c.nombre}
                {!c.activo && <Badge variant="secondary">Inactivo</Badge>}
              </DialogTitle>
              <DialogDescription>{[c.documento, c.telefono, c.notas].filter(Boolean).join(" · ") || "Sin más datos"}</DialogDescription>
            </DialogHeader>

            <div className={cn("flex items-center justify-between rounded-2xl p-4", c.saldo > 0 ? "tone-warning" : "tone-success")}>
              <div>
                <p className="eyebrow">{c.saldo > 0 ? "Debe" : "Al día"}</p>
                <p className="num font-display text-3xl font-bold">{formatCOP(Math.max(c.saldo, 0))}</p>
                {c.limiteCredito !== null && <p className="text-xs opacity-80">Cupo {formatCOP(c.limiteCredito)} · disponible {formatCOP(Math.max(c.limiteCredito - c.saldo, 0))}</p>}
              </div>
              <div className="flex gap-1">
                {wa && <Button asChild variant="outline" size="icon" aria-label="Recordar por WhatsApp"><a href={wa} target="_blank" rel="noreferrer"><MessageCircle className="text-success" /></a></Button>}
                <Button variant="outline" size="icon" onClick={() => window.open(`/estado-cuenta/${c.id}?auto=1`, "_blank", "width=900,height=700")} aria-label="Estado de cuenta"><FileText /></Button>
                {onEditar && <Button variant="outline" size="icon" onClick={() => onEditar(c)} aria-label="Editar cliente"><Pencil /></Button>}
              </div>
            </div>

            {c.saldo > 0 && (
              <form onSubmit={abonar} className="space-y-2 rounded-2xl border p-3">
                <p className="text-sm font-semibold">Registrar abono</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Input type="number" min={1} max={c.saldo} step={100} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Valor" aria-label="Valor del abono" className="h-10 w-32 flex-1" required />
                  <select value={metodo} onChange={(e) => setMetodo(e.target.value)} aria-label="Método del abono" className="h-10 rounded-md border bg-background px-2 text-sm">
                    {METODOS_PAGO.map((m) => <option key={m} value={m}>{ETIQUETA_METODO[m]}</option>)}
                  </select>
                  <Button type="button" variant="outline" size="sm" onClick={() => setValor(String(c.saldo))}>Todo</Button>
                  <Button type="submit" disabled={guardando || !valor}>{guardando ? "Guardando…" : "Abonar"}</Button>
                </div>
                {metodo === "EFECTIVO" && <p className="text-xs text-muted-foreground">El efectivo entra a tu caja abierta.</p>}
              </form>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="eyebrow mb-1.5">Ventas fiadas</p>
                {c.ventasFiadas.length === 0 ? <p className="text-sm text-muted-foreground">Ninguna todavía.</p> : (
                  <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
                    {c.ventasFiadas.map((v) => (
                      <li key={v.id} className="flex justify-between gap-2"><span>#{v.nro} <span className="text-muted-foreground">· {fechaCorta(v.fecha)}</span></span><span className="num">{formatCOP(v.fiado)}</span></li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="eyebrow mb-1.5">Abonos</p>
                {c.abonos.length === 0 ? <p className="text-sm text-muted-foreground">Ninguno todavía.</p> : (
                  <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
                    {c.abonos.map((a) => (
                      <li key={a.id} className="flex justify-between gap-2"><span>{fechaCorta(a.fecha)} <span className="text-muted-foreground">· {ETIQUETA_METODO[a.metodo] ?? a.metodo}</span></span><span className="num text-success">{formatCOP(a.valor)}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
