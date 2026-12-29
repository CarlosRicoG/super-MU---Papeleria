"use client";

import { useState } from "react";
import { PackagePlus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { KitDialog } from "./KitDialog";

type Kit = {
  id: number; nombre: string; activo: boolean; precioVenta: number; costo: number; stockActual: number;
  componentes: { productId: number; nombre: string; cantidad: number; stockActual: number }[];
};

export function KitsVista() {
  const lista = useLista<{ kits: Kit[] }>("/api/kits");
  const [nuevo, setNuevo] = useState(false);
  const kits = lista.datos?.kits ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Kits y packs</h1>
          <p className="text-muted-foreground">Un producto armado con otros (“kit escolar”, “pack de 12 lápices”). Al venderlo se descuentan sus componentes.</p>
        </div>
        <Button onClick={() => setNuevo(true)}><Plus /> Nuevo kit</Button>
      </div>

      <div className="tabla-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kit</TableHead>
              <TableHead className="hidden md:table-cell">Contiene</TableHead>
              <TableHead className="hidden text-right md:table-cell">Costo</TableHead>
              <TableHead className="text-right">Precio</TableHead>
              <TableHead className="text-right">Se pueden armar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {kits.map((k) => (
              <TableRow key={k.id} className={cn(!k.activo && "opacity-60")}>
                <TableCell className="font-medium">{k.nombre}{!k.activo && <Badge variant="secondary" className="ml-2">Inactivo</Badge>}</TableCell>
                <TableCell className="hidden text-sm text-muted-foreground md:table-cell">{k.componentes.map((c) => `${c.cantidad} × ${c.nombre}`).join(" · ")}</TableCell>
                <TableCell className="hidden text-right text-muted-foreground md:table-cell">{formatCOP(k.costo)}</TableCell>
                <TableCell className="num text-right font-bold">{formatCOP(k.precioVenta)}<span className="block text-xs font-normal text-success">gana {formatCOP(k.precioVenta - k.costo)}</span></TableCell>
                <TableCell className="text-right"><Badge className={k.stockActual === 0 ? "tone-danger" : "tone-success"}>{k.stockActual}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {lista.datos && kits.length === 0 && (
          <div className="grid place-items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary"><PackagePlus className="size-7" /></div>
            <p className="font-display text-lg font-bold">Aún no hay kits</p>
            <p className="max-w-sm text-sm text-muted-foreground">Arma uno, por ejemplo “Kit escolar primaria” con cuadernos, lápices y borrador.</p>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">El kit se vende desde el punto de venta como cualquier producto. Para cambiar su precio o desactivarlo, edítalo en Productos.</p>
      {nuevo && <KitDialog onCerrar={() => setNuevo(false)} onGuardado={lista.recargar} />}
    </div>
  );
}
