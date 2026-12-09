"use client";

import { useState } from "react";
import { Ban, Loader2, Printer, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { llamarApi } from "@/lib/cliente";
import { fechaHora } from "@/lib/fechas";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";

type Detalle = {
  id: number; nro: number; fecha: string; subtotal: number; descuento: number; total: number; ganancia: number; estado: string;
  user: { nombre: string }; customer: { id: number; nombre: string } | null; cashSession: { estado: string } | null;
  items: { id: number; cantidad: number; cantidadDevuelta: number; precioUnitario: number; subtotal: number; product: { nombre: string; unidad: string } }[];
  pagos: { id: number; metodo: string; valor: number }[];
};

export function VentaDetalleDialog({ id, puedeAnular, onCerrar, onCambio }: { id: number; puedeAnular: boolean; onCerrar: () => void; onCambio: () => void }) {
  const { datos, recargar } = useLista<{ sale: Detalle }>(`/api/sales/${id}`);
  const v = datos?.sale;
  const [accion, setAccion] = useState<"anular" | "devolver" | null>(null);
  const [motivo, setMotivo] = useState("");
  const [cantidades, setCantidades] = useState<Record<number, string>>({});
  const [reintegra, setReintegra] = useState(true);
  const [trabajando, setTrabajando] = useState(false);

  const hayDevoluciones = v?.items.some((i) => i.cantidadDevuelta > 0) ?? false;
  const reembolso = v
    ? v.items.reduce((s, i) => s + Math.round((i.precioUnitario * (Number(cantidades[i.id]) || 0) * v.total) / v.subtotal), 0)
    : 0;
  const hayCantidades = Object.values(cantidades).some((c) => Number(c) > 0);

  async function enviar(url: string, body: object, ok: string) {
    setTrabajando(true);
    try {
      const res = await llamarApi(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo completar la acción");
      toast.success(ok);
      setAccion(null);
      setMotivo("");
      setCantidades({});
      recargar();
      onCambio();
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {v ? `Venta #${v.nro}` : "Venta"}
            {v?.estado === "ANULADA" && <Badge className="tone-danger">Anulada</Badge>}
          </DialogTitle>
          <DialogDescription>{v ? `${fechaHora(v.fecha)} · atendió ${v.user.nombre}${v.customer ? ` · cliente ${v.customer.nombre}` : ""}` : "Cargando…"}</DialogDescription>
        </DialogHeader>

        {!v ? (
          <div className="grid place-items-center py-12"><Loader2 className="size-7 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-5">
            <div className="overflow-hidden rounded-xl border text-sm">
              {v.items.map((i) => (
                <div key={i.id} className="flex items-center gap-3 border-b px-3 py-2 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{i.product.nombre}</p>
                    {i.cantidadDevuelta > 0 && <p className="text-xs text-warning">Devueltas: {i.cantidadDevuelta} de {i.cantidad}</p>}
                  </div>
                  <span className="text-muted-foreground">{i.cantidad} × {formatCOP(i.precioUnitario)}</span>
                  <b className="w-24 text-right">{formatCOP(i.subtotal)}</b>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 rounded-xl bg-secondary p-4 text-sm">
              <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatCOP(v.subtotal)}</span></div>
              {v.descuento > 0 && <div className="flex justify-between text-muted-foreground"><span>Descuento</span><span>−{formatCOP(v.descuento)}</span></div>}
              <div className="flex justify-between font-display text-xl font-bold"><span>Total</span><span>{formatCOP(v.total)}</span></div>
              <div className="flex justify-between border-t pt-1.5 text-xs text-muted-foreground"><span>Ganancia de esta venta</span><span>{formatCOP(v.ganancia)}</span></div>
            </div>

            <ul className="divide-y rounded-xl border text-sm">
              {v.pagos.map((p) => <li key={p.id} className="flex justify-between px-3 py-2"><span>{ETIQUETA_METODO[p.metodo] ?? p.metodo}</span><b>{formatCOP(p.valor)}</b></li>)}
            </ul>

            {accion === null && (
              <div className="flex flex-wrap justify-end gap-2">
                <Button asChild variant="outline"><a href={`/ticket/${v.id}`} target="_blank" rel="noreferrer"><Printer /> Ver ticket</a></Button>
                {puedeAnular && v.estado === "COMPLETADA" && (
                  <>
                    <Button variant="outline" onClick={() => setAccion("devolver")}><Undo2 /> Devolución</Button>
                    <Button variant="outline" onClick={() => setAccion("anular")}><Ban /> Anular</Button>
                  </>
                )}
              </div>
            )}

            {accion === "anular" && (
              <form className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4" onSubmit={(e) => { e.preventDefault(); enviar(`/api/sales/${id}/void`, { motivo }, "Venta anulada"); }}>
                <p className="text-sm text-muted-foreground">
                  Se repone el stock y la venta deja de contar en las cifras.
                  {hayDevoluciones && <b className="text-destructive"> Esta venta ya tiene devoluciones y no se puede anular.</b>}
                  {v.cashSession?.estado === "CERRADA" && <b className="text-destructive"> La caja de esa venta ya cerró: usa una devolución.</b>}
                </p>
                <div className="space-y-2"><Label htmlFor="an-v-motivo">Motivo</Label><Input id="an-v-motivo" required minLength={3} maxLength={300} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: error al cobrar, el cliente se arrepintió…" /></div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
                  <Button type="submit" variant="destructive" disabled={trabajando}>{trabajando ? "Anulando…" : "Anular venta"}</Button>
                </div>
              </form>
            )}

            {accion === "devolver" && (
              <form
                className="space-y-3 rounded-xl border p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const items = v.items.filter((i) => Number(cantidades[i.id]) > 0).map((i) => ({ saleItemId: i.id, cantidad: Number(cantidades[i.id]) }));
                  enviar(`/api/sales/${id}/returns`, { items, motivo, reintegraStock: reintegra }, "Devolución registrada");
                }}
              >
                <p className="text-sm font-medium">¿Qué se devuelve?</p>
                <div className="space-y-2">
                  {v.items.map((i) => {
                    const disponible = i.cantidad - i.cantidadDevuelta;
                    return (
                      <div key={i.id} className="flex items-center gap-3 text-sm">
                        <span className="min-w-0 flex-1 truncate">{i.product.nombre} <span className="text-xs text-muted-foreground">(máx. {disponible})</span></span>
                        <Input type="number" min={0} max={disponible} step={1} disabled={disponible === 0} value={cantidades[i.id] ?? ""} onChange={(e) => setCantidades((c) => ({ ...c, [i.id]: e.target.value }))} placeholder="0" aria-label={`Cantidad a devolver de ${i.product.nombre}`} className="h-9 w-20 text-right" />
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-2"><Label htmlFor="dv-motivo">Motivo</Label><Input id="dv-motivo" required minLength={3} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: salió defectuoso, se equivocó de color…" /></div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div><Label htmlFor="dv-stock">Volver al inventario</Label><p className="text-xs text-muted-foreground">Apágalo si el producto está dañado.</p></div>
                  <Switch id="dv-stock" checked={reintegra} onCheckedChange={setReintegra} />
                </div>
                <p className="rounded-lg bg-secondary px-3 py-2 text-sm">Se devolverán <b>{formatCOP(reembolso)}</b> al cliente (proporcional al descuento) por el mismo medio de pago.</p>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
                  <Button type="submit" disabled={trabajando || !hayCantidades}>{trabajando ? "Registrando…" : "Registrar devolución"}</Button>
                </div>
              </form>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
