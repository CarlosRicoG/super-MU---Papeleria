"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { llamarApi } from "@/lib/cliente";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { productosParaConteo } from "@/modules/inventario/service";

type Producto = Awaited<ReturnType<typeof productosParaConteo>>[number];

export function ConteoVista({ productos }: { productos: Producto[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [contado, setContado] = useState<Record<number, string>>({});
  const [nota, setNota] = useState("Conteo físico");
  const [guardando, setGuardando] = useState(false);

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? productos.filter((p) => p.nombre.toLowerCase().includes(t) || p.sku?.toLowerCase().includes(t) || p.category.nombre.toLowerCase().includes(t)) : productos;
  }, [productos, q]);

  const cambios = productos
    .map((p) => ({ p, valor: contado[p.id] }))
    .filter((x) => x.valor !== undefined && x.valor !== "" && Number.isInteger(Number(x.valor)) && Number(x.valor) >= 0 && Number(x.valor) !== x.p.stockActual)
    .map((x) => ({ p: x.p, contado: Number(x.valor), dif: Number(x.valor) - x.p.stockActual }));
  const valorDif = cambios.reduce((a, c) => a + c.dif * c.p.precioCompra, 0);

  async function aplicar() {
    if (nota.trim().length < 3) return toast.error("Escribe una observación (mínimo 3 caracteres)");
    setGuardando(true);
    try {
      const res = await llamarApi("/api/inventory/count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observacion: nota, items: cambios.map((c) => ({ productId: c.p.id, stockContado: c.contado })) }),
      });
      const datos = await res.json();
      if (!res.ok) return toast.error(datos.error ?? "No se pudo guardar el conteo");
      toast.success(`Conteo aplicado: ${datos.ajustados} productos ajustados`);
      setContado({});
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Conteo físico</h1>
        <p className="text-sm text-muted-foreground">Cuenta lo que hay en las repisas y escribe la cantidad. Solo se ajustan los productos que difieren del sistema.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto, código o categoría…" className="pl-9" aria-label="Buscar producto" />
        </div>
        <Input value={nota} onChange={(e) => setNota(e.target.value)} className="w-56" aria-label="Observación del conteo" maxLength={300} />
      </div>

      <Card className="overflow-hidden rounded-2xl">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr><th className="p-3">Producto</th><th className="p-3 text-right">Sistema</th><th className="w-32 p-3">Contado</th><th className="p-3 text-right">Diferencia</th></tr>
          </thead>
          <tbody>
            {visibles.map((p) => {
              const v = contado[p.id];
              const n = v === undefined || v === "" ? null : Number(v);
              const dif = n === null || !Number.isInteger(n) || n < 0 ? null : n - p.stockActual;
              return (
                <tr key={p.id} className="border-t">
                  <td className="p-3"><p className="font-medium">{p.nombre}</p><p className="text-xs text-muted-foreground">{p.category.nombre}{p.sku ? ` · ${p.sku}` : ""}</p></td>
                  <td className="p-3 text-right tabular-nums">{p.stockActual} {p.unidad}</td>
                  <td className="p-3"><Input type="number" min={0} step={1} inputMode="numeric" value={v ?? ""} onChange={(e) => setContado({ ...contado, [p.id]: e.target.value })} aria-label={`Contado de ${p.nombre}`} /></td>
                  <td className={cn("p-3 text-right font-semibold tabular-nums", dif === null || dif === 0 ? "text-muted-foreground" : dif > 0 ? "text-success" : "text-destructive")}>
                    {dif === null ? "—" : dif > 0 ? `+${dif}` : dif}
                  </td>
                </tr>
              );
            })}
            {visibles.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No hay productos que coincidan</td></tr>}
          </tbody>
        </table>
      </Card>

      <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 shadow-lg">
        <p className="text-sm">
          <strong>{cambios.length}</strong> con diferencia
          {cambios.length > 0 && <> · valor al costo: <strong className={valorDif < 0 ? "text-destructive" : ""}>{formatCOP(valorDif)}</strong></>}
        </p>
        <Button onClick={aplicar} disabled={cambios.length === 0 || guardando}><ClipboardCheck /> Aplicar conteo</Button>
      </div>
    </div>
  );
}
