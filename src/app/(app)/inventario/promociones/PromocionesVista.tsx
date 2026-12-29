"use client";

import { useState } from "react";
import { BadgePercent, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { llamarApi } from "@/lib/cliente";
import { fechaCorta } from "@/lib/fechas";
import { formatCOP } from "@/lib/money";
import { describirPromo } from "@/lib/promos";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { PromoDialog } from "./PromoDialog";

type Fila = {
  id: number; nombre: string; tipo: string; cantidadMin: number; valor: number; activo: boolean; vigente: boolean;
  desde: string | null; hasta: string | null; product: { nombre: string } | null; category: { nombre: string } | null;
};

export function PromocionesVista() {
  const lista = useLista<{ promos: Fila[] }>("/api/promotions");
  const [nueva, setNueva] = useState(false);

  async function alternar(p: Fila, activo: boolean) {
    const res = await llamarApi(`/api/promotions/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activo }) });
    if (!res.ok) return void toast.error("No se pudo cambiar la promoción");
    toast.success(activo ? "Promoción activada" : "Promoción desactivada");
    lista.recargar();
  }

  const promos = lista.datos?.promos ?? [];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Promociones</h1>
          <p className="text-muted-foreground">Descuentos que el punto de venta aplica solo: 3x2, porcentaje o precio por mayor.</p>
        </div>
        <Button onClick={() => setNueva(true)}><Plus /> Nueva promoción</Button>
      </div>

      <div className="tabla-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Promoción</TableHead>
              <TableHead>Regla</TableHead>
              <TableHead className="hidden md:table-cell">Aplica a</TableHead>
              <TableHead className="hidden lg:table-cell">Vigencia</TableHead>
              <TableHead className="text-right">Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {promos.map((p) => (
              <TableRow key={p.id} className={cn(!p.activo && "opacity-60")}>
                <TableCell className="font-medium">{p.nombre}</TableCell>
                <TableCell><Badge variant="secondary">{describirPromo(p, formatCOP)}</Badge></TableCell>
                <TableCell className="hidden md:table-cell">{p.product ? p.product.nombre : `Categoría ${p.category?.nombre}`}</TableCell>
                <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                  {p.desde || p.hasta ? `${p.desde ? fechaCorta(p.desde) : "…"} → ${p.hasta ? fechaCorta(p.hasta) : "…"}` : "Siempre"}
                  {p.activo && !p.vigente && <span className="ml-2 text-warning">fuera de fecha</span>}
                </TableCell>
                <TableCell className="text-right"><Switch checked={p.activo} onCheckedChange={(v) => alternar(p, v)} aria-label={`Activar ${p.nombre}`} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {lista.datos && promos.length === 0 && (
          <div className="grid place-items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary"><BadgePercent className="size-7" /></div>
            <p className="font-display text-lg font-bold">Aún no hay promociones</p>
            <p className="max-w-sm text-sm text-muted-foreground">Crea la primera, por ejemplo “3x2 en cuadernos” para la temporada escolar.</p>
          </div>
        )}
      </div>

      {nueva && <PromoDialog onCerrar={() => setNueva(false)} onGuardado={lista.recargar} />}
    </div>
  );
}
