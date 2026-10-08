"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { llamarApi } from "@/lib/cliente";
import type { ProveedorFila } from "./tipos";

type Form = {
  nombre: string; empresa: string; nit: string; contacto: string; telefono: string; whatsapp: string;
  correo: string; direccion: string; notas: string; activo: boolean;
};

const desde = (p: ProveedorFila | null): Form => ({
  nombre: p?.nombre ?? "", empresa: p?.empresa ?? "", nit: p?.nit ?? "", contacto: p?.contacto ?? "",
  telefono: p?.telefono ?? "", whatsapp: p?.whatsapp ?? "", correo: p?.correo ?? "", direccion: p?.direccion ?? "",
  notas: p?.notas ?? "", activo: p?.activo ?? true,
});

export function ProveedorDialog({
  proveedor, onCerrar, onGuardado,
}: {
  proveedor: ProveedorFila | null;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [f, setF] = useState<Form>(() => desde(proveedor));
  const [guardando, setGuardando] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const { activo, ...datos } = f;
      const res = await llamarApi(proveedor ? `/api/suppliers/${proveedor.id}` : "/api/suppliers", {
        method: proveedor ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(proveedor ? { ...datos, activo } : datos),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo guardar el proveedor");
        return;
      }
      toast.success(proveedor ? "Proveedor actualizado" : "Proveedor creado");
      onGuardado();
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  const campo = (id: string, etiqueta: string, k: keyof Form, extra: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} value={f[k] as string} onChange={(e) => set(k, e.target.value as never)} {...extra} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{proveedor ? "Editar proveedor" : "Nuevo proveedor"}</DialogTitle>
            <DialogDescription>Solo el nombre es obligatorio; completa lo demás para contactarlo rápido.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">{campo("s-nombre", "Nombre", "nombre", { required: true, autoFocus: true })}</div>
            {campo("s-empresa", "Razón social", "empresa")}
            {campo("s-nit", "NIT", "nit")}
            {campo("s-contacto", "Persona de contacto", "contacto")}
            {campo("s-correo", "Correo", "correo", { type: "email" })}
            {campo("s-tel", "Teléfono", "telefono", { inputMode: "tel" })}
            {campo("s-wa", "WhatsApp", "whatsapp", { inputMode: "tel", placeholder: "Si es distinto al teléfono" })}
            <div className="sm:col-span-2">{campo("s-dir", "Dirección", "direccion")}</div>
            <div className="sm:col-span-2">{campo("s-notas", "Notas", "notas", { placeholder: "Condiciones de pago, días de entrega…" })}</div>
            {proveedor && (
              <div className="flex items-center justify-between rounded-xl border p-3 sm:col-span-2">
                <div>
                  <Label htmlFor="s-activo">Proveedor activo</Label>
                  <p className="text-xs text-muted-foreground">Desactívalo en vez de borrarlo: conserva su historial de compras.</p>
                </div>
                <Switch id="s-activo" checked={f.activo} onCheckedChange={(v) => set("activo", v)} />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
