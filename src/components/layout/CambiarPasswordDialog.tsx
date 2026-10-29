"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { llamarApi } from "@/lib/cliente";

export function CambiarPasswordDialog({ abierto, onCambiar }: { abierto: boolean; onCambiar: (a: boolean) => void }) {
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [guardando, setGuardando] = useState(false);

  function cerrar(a: boolean) {
    if (!a) { setActual(""); setNueva(""); setRepetida(""); }
    onCambiar(a);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (nueva !== repetida) return void toast.error("Las contraseñas nuevas no coinciden");
    setGuardando(true);
    try {
      const res = await llamarApi("/api/auth/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actual, nueva }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo cambiar la contraseña");
      toast.success("Contraseña actualizada");
      cerrar(false);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={cerrar}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Cambiar mi contraseña</DialogTitle>
          <DialogDescription>Mínimo 8 caracteres. Tu sesión actual sigue abierta.</DialogDescription>
        </DialogHeader>
        <form onSubmit={guardar} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pw-actual">Contraseña actual</Label>
            <Input id="pw-actual" type="password" autoComplete="current-password" required autoFocus value={actual} onChange={(e) => setActual(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw-nueva">Nueva contraseña</Label>
            <Input id="pw-nueva" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={nueva} onChange={(e) => setNueva(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw-repetida">Repite la nueva contraseña</Label>
            <Input id="pw-repetida" type="password" autoComplete="new-password" required value={repetida} onChange={(e) => setRepetida(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={guardando}>{guardando && <Loader2 className="animate-spin" />} Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
