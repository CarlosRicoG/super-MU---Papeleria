"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mail, MapPin, MessageCircle, Pencil, Phone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { llamarApi } from "@/lib/cliente";
import { enlaceWhatsApp } from "@/lib/contacto";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProveedorDetalle, ProveedorFila } from "./tipos";

const ESTADO_PAGO: Record<string, string> = {
  PAGADA: "bg-mint/25 text-success hover:bg-mint/25",
  PARCIAL: "bg-accent/35 text-amber-900 hover:bg-accent/35",
  PENDIENTE: "bg-coral/25 text-destructive hover:bg-coral/25",
};

export function ProveedorDetalleDialog({
  id, onCerrar, onEditar,
}: {
  id: number;
  onCerrar: () => void;
  onEditar: (p: ProveedorFila) => void;
}) {
  const [p, setP] = useState<ProveedorDetalle | null>(null);
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar; // referencia estable: el efecto solo depende del id

  useEffect(() => {
    let vigente = true;
    llamarApi(`/api/suppliers/${id}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const { supplier } = await res.json();
        if (vigente) setP(supplier);
      })
      .catch(() => {
        toast.error("No se pudo cargar el proveedor");
        cerrarRef.current();
      });
    return () => { vigente = false; };
  }, [id]);

  const wa = enlaceWhatsApp(p?.whatsapp ?? p?.telefono);

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        {!p ? (
          <>
            <DialogHeader>
              <DialogTitle>Proveedor</DialogTitle>
              <DialogDescription>Cargando…</DialogDescription>
            </DialogHeader>
            <div className="grid place-items-center py-12"><Loader2 className="size-7 animate-spin text-primary" /></div>
          </>
        ) : (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {p.nombre}
                {!p.activo && <Badge variant="secondary">Inactivo</Badge>}
              </DialogTitle>
              <DialogDescription>{[p.empresa, p.nit && `NIT ${p.nit}`].filter(Boolean).join(" · ") || "Sin datos de empresa"}</DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-3 gap-3">
              {[
                ["Total comprado", formatCOP(p.totalComprado), "bg-secondary"],
                ["Saldo pendiente", formatCOP(p.saldoPendiente), p.saldoPendiente > 0 ? "bg-accent/35" : "bg-mint/20"],
                ["Productos", String(p.totalProductos), "bg-secondary"],
              ].map(([t, v, c]) => (
                <div key={t} className={cn("rounded-xl p-3", c)}>
                  <p className="text-xs text-muted-foreground">{t}</p>
                  <p className="truncate font-display text-lg font-bold">{v}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 text-sm">
              {p.contacto && <span className="rounded-full bg-muted px-3 py-1">👤 {p.contacto}</span>}
              {p.telefono && <a href={`tel:${p.telefono}`} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 hover:bg-secondary"><Phone className="size-3.5" />{p.telefono}</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-mint/25 px-3 py-1 text-success hover:bg-mint/40"><MessageCircle className="size-3.5" />WhatsApp</a>}
              {p.correo && <a href={`mailto:${p.correo}`} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 hover:bg-secondary"><Mail className="size-3.5" />{p.correo}</a>}
              {p.direccion && <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1"><MapPin className="size-3.5" />{p.direccion}</span>}
            </div>
            {p.notas && <p className="rounded-xl bg-secondary/60 p-3 text-sm text-muted-foreground">{p.notas}</p>}

            <div>
              <h4 className="mb-2 font-bold">Últimas compras</h4>
              {p.compras.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aún no hay compras a este proveedor.</p>
              ) : (
                <div className="overflow-hidden rounded-xl border">
                  {p.compras.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0">
                      <span className="w-20 shrink-0 text-muted-foreground">{new Date(c.fecha).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}</span>
                      <span className="flex-1 truncate">{c.nroFactura ?? `Compra #${c.id}`}</span>
                      <span className="font-semibold">{formatCOP(c.total)}</span>
                      {c.estado === "ANULADA" ? <Badge variant="secondary">Anulada</Badge> : <Badge className={ESTADO_PAGO[c.estadoPago]}>{c.estadoPago === "PAGADA" ? "Pagada" : c.estadoPago === "PARCIAL" ? `Debe ${formatCOP(c.total - c.pagado)}` : "Pendiente"}</Badge>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {p.productosSuministra.length > 0 && (
              <div>
                <h4 className="mb-2 font-bold">Productos que suministra <span className="font-normal text-muted-foreground">({p.totalProductos})</span></h4>
                <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {p.productosSuministra.map((x) => (
                    <li key={x.id} className="flex justify-between gap-2 border-b py-1">
                      <span className="truncate">{x.nombre}</span>
                      <span className={cn("shrink-0 text-xs font-medium", x.stockActual <= x.stockMinimo ? "text-destructive" : "text-muted-foreground")}>{x.stockActual} {x.unidad}</span>
                    </li>
                  ))}
                </ul>
                {p.totalProductos > p.productosSuministra.length && (
                  <p className="mt-1 text-xs text-muted-foreground">y {p.totalProductos - p.productosSuministra.length} más…</p>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => onEditar({ ...p, productos: p.totalProductos })}>
                <Pencil /> Editar proveedor
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
