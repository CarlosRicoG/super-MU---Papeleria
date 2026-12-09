"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { llamarApi } from "@/lib/cliente";
import type { ClienteFila } from "./tipos";

/** Crea o edita un cliente. Se reutiliza en la pantalla de venta para crear uno al vuelo. */
export function ClienteDialog({
  cliente, onCerrar, onGuardado,
}: {
  cliente: ClienteFila | null;
  onCerrar: () => void;
  onGuardado: (c: ClienteFila) => void;
}) {
  const [nombre, setNombre] = useState(cliente?.nombre ?? "");
  const [documento, setDocumento] = useState(cliente?.documento ?? "");
  const [telefono, setTelefono] = useState(cliente?.telefono ?? "");
  const [notas, setNotas] = useState(cliente?.notas ?? "");
  const [cupo, setCupo] = useState(cliente?.limiteCredito != null ? String(cliente.limiteCredito) : "");
  const [activo, setActivo] = useState(cliente?.activo ?? true);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const datos = { nombre, documento, telefono, notas, limiteCredito: cupo.trim() === "" ? null : Number(cupo) };
      const res = await llamarApi(cliente ? `/api/customers/${cliente.id}` : "/api/customers", {
        method: cliente ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cliente ? { ...datos, activo } : datos),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo guardar el cliente");
      toast.success(cliente ? "Cliente actualizado" : "Cliente creado");
      onGuardado({ fiado: 0, abonado: 0, saldo: 0, ...data.customer });
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{cliente ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
            <DialogDescription>Solo el nombre es obligatorio. El cupo es lo máximo que puede deber a la vez.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="c-nombre">Nombre</Label>
              <Input id="c-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required autoFocus />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-doc">Documento</Label>
              <Input id="c-doc" value={documento} onChange={(e) => setDocumento(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-tel">Celular / WhatsApp</Label>
              <Input id="c-tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="c-cupo">Cupo de crédito (opcional)</Label>
              <Input id="c-cupo" type="number" min={0} step={1000} value={cupo} onChange={(e) => setCupo(e.target.value)} placeholder="Sin tope" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="c-notas">Notas</Label>
              <Input id="c-notas" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej: vecina, paga los viernes" />
            </div>
            {cliente && (
              <label className="flex items-center gap-3 sm:col-span-2">
                <Switch checked={activo} onCheckedChange={setActivo} />
                <span className="text-sm">Cliente activo</span>
              </label>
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
