"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { llamarApi } from "@/lib/cliente";
import { aFechaIso } from "@/lib/fechas";
import { ETIQUETA_METODO, METODOS_PAGO } from "@/lib/metodos";
import { CATEGORIAS_GASTO } from "@/modules/caja/schema";

export function GastoDialog({ onCerrar, onGuardado }: { onCerrar: () => void; onGuardado: () => void }) {
  const [categoria, setCategoria] = useState<string>("Servicios");
  const [concepto, setConcepto] = useState("");
  const [valor, setValor] = useState("");
  const [metodoPago, setMetodoPago] = useState<string>("EFECTIVO");
  const [fecha, setFecha] = useState(aFechaIso(new Date()));
  const [guardando, setGuardando] = useState(false);
  const efectivo = metodoPago === "EFECTIVO";

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await llamarApi("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoria, concepto, valor: Number(valor), metodoPago, ...(efectivo ? {} : { fecha }) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo registrar el gasto");
      toast.success("Gasto registrado");
      onGuardado();
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="rounded-2xl sm:max-w-lg">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Registrar gasto</DialogTitle>
            <DialogDescription>
              {efectivo ? "Sale del efectivo de la caja abierta." : "Pagado por otro medio: no afecta el efectivo de la caja."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Categoría</Label>
              <Select value={categoria} onValueChange={setCategoria}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIAS_GASTO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Se pagó con</Label>
              <Select value={metodoPago} onValueChange={setMetodoPago}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{METODOS_PAGO.map((m) => <SelectItem key={m} value={m}>{ETIQUETA_METODO[m]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="g-concepto">Concepto</Label>
              <Input id="g-concepto" required minLength={3} maxLength={120} autoFocus value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej.: recibo de la luz, flete de mercancía…" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-valor">Valor</Label>
              <Input id="g-valor" type="number" min={1} step={1} required value={valor} onChange={(e) => setValor(e.target.value)} />
            </div>
            {!efectivo && (
              <div className="space-y-2">
                <Label htmlFor="g-fecha">Fecha</Label>
                <Input id="g-fecha" type="date" max={aFechaIso(new Date())} value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Registrar gasto"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
