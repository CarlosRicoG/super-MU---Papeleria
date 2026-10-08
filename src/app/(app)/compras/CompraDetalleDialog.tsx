"use client";

import { useState } from "react";
import { Ban, Loader2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { llamarApi } from "@/lib/cliente";
import { fechaHora } from "@/lib/fechas";
import { ETIQUETA_METODO, METODOS_PAGO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { EstadoPagoBadge } from "./EstadoPagoBadge";

type Detalle = {
  id: number; fecha: string; nroFactura: string | null; notas: string | null; total: number; pagado: number; estadoPago: string; estado: string;
  supplier: { id: number; nombre: string }; user: { nombre: string };
  items: { id: number; cantidad: number; precioUnitario: number; subtotal: number; product: { nombre: string; unidad: string } }[];
  payments: { id: number; valor: number; metodo: string; fecha: string; user: { nombre: string } }[];
};

export function CompraDetalleDialog({ id, onCerrar, onCambio }: { id: number; onCerrar: () => void; onCambio: () => void }) {
  const { datos, recargar } = useLista<{ purchase: Detalle }>(`/api/purchases/${id}`);
  const c = datos?.purchase;
  const [accion, setAccion] = useState<"abono" | "anular" | null>(null);
  const [valor, setValor] = useState("");
  const [metodo, setMetodo] = useState<string>("TRANSFERENCIA");
  const [motivo, setMotivo] = useState("");
  const [trabajando, setTrabajando] = useState(false);
  const saldo = c ? c.total - c.pagado : 0;

  async function enviar(url: string, body: object, ok: string) {
    setTrabajando(true);
    try {
      const res = await llamarApi(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo completar la acción");
      toast.success(ok);
      setAccion(null);
      setValor("");
      setMotivo("");
      recargar();
      onCambio();
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{c ? `Compra a ${c.supplier.nombre}` : "Compra"}</DialogTitle>
          <DialogDescription>{c ? `${c.nroFactura ? `Factura ${c.nroFactura} · ` : ""}${fechaHora(c.fecha)} · registró ${c.user.nombre}` : "Cargando…"}</DialogDescription>
        </DialogHeader>
        {!c ? (
          <div className="grid place-items-center py-12"><Loader2 className="size-7 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Total</p><p className="font-display text-lg font-bold">{formatCOP(c.total)}</p></div>
              <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Pagado</p><p className="font-display text-lg font-bold">{formatCOP(c.pagado)}</p></div>
              <div className="flex flex-col justify-center rounded-xl bg-secondary p-3"><EstadoPagoBadge c={c} /></div>
            </div>

            <div className="overflow-hidden rounded-xl border text-sm">
              {c.items.map((i) => (
                <div key={i.id} className="flex items-center gap-3 border-b px-3 py-2 last:border-b-0">
                  <span className="min-w-0 flex-1 truncate">{i.product.nombre}</span>
                  <span className="text-muted-foreground">{i.cantidad} {i.product.unidad} × {formatCOP(i.precioUnitario)}</span>
                  <b className="w-24 text-right">{formatCOP(i.subtotal)}</b>
                </div>
              ))}
            </div>
            {c.notas && <p className="rounded-xl bg-secondary/60 p-3 text-sm text-muted-foreground">{c.notas}</p>}

            {c.payments.length > 0 && (
              <div>
                <h4 className="mb-2 font-bold">Abonos</h4>
                <ul className="divide-y rounded-xl border text-sm">
                  {c.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between px-3 py-2">
                      <span>{fechaHora(p.fecha)} · {ETIQUETA_METODO[p.metodo] ?? p.metodo}</span>
                      <b>{formatCOP(p.valor)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {c.estado === "CONFIRMADA" && accion === null && (
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setAccion("anular")}><Ban /> Anular compra</Button>
                {saldo > 0 && <Button onClick={() => { setAccion("abono"); setValor(String(saldo)); }}><Wallet /> Registrar abono</Button>}
              </div>
            )}

            {accion === "abono" && (
              <form className="space-y-3 rounded-xl border p-4" onSubmit={(e) => { e.preventDefault(); enviar(`/api/purchases/${id}/pay`, { valor: Number(valor), metodo }, "Abono registrado"); }}>
                <p className="text-sm text-muted-foreground">Saldo pendiente: <b className="text-foreground">{formatCOP(saldo)}</b></p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="ab-valor">Valor del abono</Label><Input id="ab-valor" type="number" min={1} max={saldo} step={1} autoFocus required value={valor} onChange={(e) => setValor(e.target.value)} /></div>
                  <div className="space-y-2">
                    <Label>Se pagó con</Label>
                    <Select value={metodo} onValueChange={setMetodo}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{METODOS_PAGO.map((m) => <SelectItem key={m} value={m}>{ETIQUETA_METODO[m]}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
                  <Button type="submit" disabled={trabajando}>{trabajando ? "Guardando…" : "Registrar abono"}</Button>
                </div>
              </form>
            )}

            {accion === "anular" && (
              <form className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4" onSubmit={(e) => { e.preventDefault(); enviar(`/api/purchases/${id}/void`, { motivo }, "Compra anulada"); }}>
                <p className="text-sm text-muted-foreground">Se devolverá el stock que entró con esta compra. Si ya vendiste parte de esa mercancía, no se podrá anular.</p>
                <div className="space-y-2"><Label htmlFor="an-motivo">Motivo</Label><Input id="an-motivo" required minLength={3} maxLength={300} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: se digitó dos veces, llegó equivocada…" /></div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
                  <Button type="submit" variant="destructive" disabled={trabajando}>{trabajando ? "Anulando…" : "Anular compra"}</Button>
                </div>
              </form>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
