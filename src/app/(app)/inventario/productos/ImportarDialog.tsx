"use client";

import { llamarApi } from "@/lib/cliente";
import { useRef, useState } from "react";
import { CheckCircle2, Download, FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Resultado = { creados: number; omitidos: number; errores: { fila: number; mensaje: string }[] };

export function ImportarDialog({ onCerrar, onImportado }: { onCerrar: () => void; onImportado: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  async function importar() {
    if (!archivo) return;
    setCargando(true);
    try {
      const csv = await archivo.text();
      const res = await llamarApi("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo importar el archivo");
        return;
      }
      setResultado(data);
      if (data.creados > 0) {
        toast.success(`${data.creados} producto${data.creados === 1 ? "" : "s"} importado${data.creados === 1 ? "" : "s"}`);
        onImportado();
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Importar productos desde CSV</DialogTitle>
          <DialogDescription>
            Columnas: <b>nombre</b> y <b>categoria</b> son obligatorias; opcionales: sku, barcode, marca, precio_compra,
            precio_venta, stock, stock_minimo, unidad, tipo. Las categorías nuevas se crean solas.
          </DialogDescription>
        </DialogHeader>

        {!resultado ? (
          <div className="space-y-4">
            <a href="/ejemplo-productos.csv" download className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
              <Download className="size-4" /> Descargar archivo de ejemplo
            </a>
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-input bg-secondary/50 px-6 py-10 text-center transition-colors hover:border-primary hover:bg-secondary"
            >
              <FileUp className="size-8 text-primary" />
              <span className="font-medium">{archivo ? archivo.name : "Elige tu archivo .csv"}</span>
              <span className="text-xs text-muted-foreground">
                {archivo ? `${(archivo.size / 1024).toFixed(1)} KB` : "Desde Excel: Guardar como → CSV"}
              </span>
            </button>
            <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
            <DialogFooter>
              <Button variant="outline" onClick={onCerrar}>Cancelar</Button>
              <Button onClick={importar} disabled={!archivo || cargando}>
                {cargando && <Loader2 className="animate-spin" />}
                {cargando ? "Importando…" : "Importar"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-mint/20 p-4">
              <CheckCircle2 className="size-8 shrink-0 text-success" />
              <div>
                <p className="font-bold">{resultado.creados} creados</p>
                <p className="text-sm text-muted-foreground">
                  {resultado.omitidos} ya existían · {resultado.errores.length - resultado.omitidos} con errores
                </p>
              </div>
            </div>
            {resultado.errores.length > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-xl border text-sm">
                {resultado.errores.map((e) => (
                  <div key={e.fila} className="flex gap-3 border-b px-3 py-2 last:border-b-0">
                    <span className="w-14 shrink-0 font-semibold text-destructive">Fila {e.fila}</span>
                    <span className="text-muted-foreground">{e.mensaje}</span>
                  </div>
                ))}
              </div>
            )}
            <DialogFooter>
              <Button onClick={onCerrar}>Listo</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
