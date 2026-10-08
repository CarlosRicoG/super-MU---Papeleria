"use client";

import { llamarApi } from "@/lib/cliente";
import { useState } from "react";
import { Check, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { CategoriaFila } from "./tipos";

export function CategoriasDialog({
  categorias, onCerrar, onCambio,
}: {
  categorias: CategoriaFila[];
  onCerrar: () => void;
  onCambio: () => void;
}) {
  const [nueva, setNueva] = useState("");
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [nombreEdit, setNombreEdit] = useState("");

  async function enviar(url: string, method: string, body: object, ok: string) {
    const res = await llamarApi(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error ?? "No se pudo guardar");
      return false;
    }
    toast.success(ok);
    onCambio();
    return true;
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Categorías</DialogTitle>
          <DialogDescription>Renombrar o desactivar una categoría no afecta el historial de sus productos.</DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await enviar("/api/categories", "POST", { nombre: nueva }, "Categoría creada")) setNueva("");
          }}
        >
          <Input value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder="Nueva categoría…" required />
          <Button type="submit"><Plus /> Agregar</Button>
        </form>

        <ul className="divide-y rounded-xl border">
          {categorias.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-3 py-2.5">
              {editandoId === c.id ? (
                <form
                  className="flex flex-1 items-center gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (await enviar(`/api/categories/${c.id}`, "PATCH", { nombre: nombreEdit }, "Categoría renombrada")) setEditandoId(null);
                  }}
                >
                  <Input value={nombreEdit} onChange={(e) => setNombreEdit(e.target.value)} autoFocus required className="h-9" />
                  <Button type="submit" size="icon" variant="ghost" aria-label="Guardar"><Check /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Cancelar" onClick={() => setEditandoId(null)}><X /></Button>
                </form>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className={c.activo ? "font-medium" : "font-medium text-muted-foreground line-through"}>{c.nombre}</p>
                    <p className="text-xs text-muted-foreground">{c.productos} {c.productos === 1 ? "producto" : "productos"}</p>
                  </div>
                  <Button
                    size="icon" variant="ghost" aria-label={`Renombrar ${c.nombre}`}
                    onClick={() => { setEditandoId(c.id); setNombreEdit(c.nombre); }}
                  >
                    <Pencil />
                  </Button>
                  <Switch
                    checked={c.activo}
                    aria-label={`${c.activo ? "Desactivar" : "Activar"} ${c.nombre}`}
                    onCheckedChange={(v) => enviar(`/api/categories/${c.id}`, "PATCH", { activo: v }, v ? "Categoría activada" : "Categoría desactivada")}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
