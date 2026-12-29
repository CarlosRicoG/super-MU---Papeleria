"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText, Plus, Printer, ShoppingCart, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { llamarApi } from "@/lib/cliente";
import { fechaCorta } from "@/lib/fechas";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { CotizacionDialog } from "./CotizacionDialog";

type Fila = { id: number; nro: number; cliente: string; fecha: string; vigenteHasta: string; total: number; estado: string; vencida: boolean; _count: { items: number } };

const ESTADO = (f: Fila) =>
  f.estado === "CONVERTIDA" ? { texto: "Vendida", tono: "tone-success" } : f.estado === "CANCELADA" ? { texto: "Cancelada", tono: "bg-secondary text-muted-foreground" } : f.vencida ? { texto: "Vencida", tono: "tone-warning" } : { texto: "Abierta", tono: "tone-info" };

export function CotizacionesVista() {
  const [estado, setEstado] = useState("");
  const lista = useLista<{ items: Fila[]; total: number }>(`/api/quotes?pageSize=50${estado ? `&estado=${estado}` : ""}`);
  const [nueva, setNueva] = useState(false);

  async function cancelar(f: Fila) {
    if (!window.confirm(`¿Cancelar la cotización #${f.nro}?`)) return;
    const res = await llamarApi(`/api/quotes/${f.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ estado: "CANCELADA" }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return void toast.error(data.error ?? "No se pudo cancelar");
    toast.success("Cotización cancelada");
    lista.recargar();
  }

  const items = lista.datos?.items ?? [];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Cotizaciones</h1>
          <p className="text-muted-foreground">Presupuestos para colegios, oficinas o clientes grandes. Se imprimen y se convierten en venta con un clic.</p>
        </div>
        <Button onClick={() => setNueva(true)}><Plus /> Nueva cotización</Button>
      </div>

      <div className="barra-filtros">
        <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado" className="h-10 rounded-md border bg-card px-2 text-sm">
          <option value="">Todas</option>
          <option value="ABIERTA">Abiertas</option>
          <option value="CONVERTIDA">Vendidas</option>
          <option value="CANCELADA">Canceladas</option>
        </select>
      </div>

      <div className="tabla-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N°</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead className="hidden md:table-cell">Fecha</TableHead>
              <TableHead className="hidden md:table-cell">Vigente hasta</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((f) => {
              const e = ESTADO(f);
              const abierta = f.estado === "ABIERTA";
              return (
                <TableRow key={f.id} className={cn(!abierta && "opacity-70")}>
                  <TableCell className="font-medium">#{f.nro}</TableCell>
                  <TableCell>{f.cliente}<span className="ml-2 text-xs text-muted-foreground">{f._count.items} {f._count.items === 1 ? "producto" : "productos"}</span></TableCell>
                  <TableCell className="hidden md:table-cell">{fechaCorta(f.fecha)}</TableCell>
                  <TableCell className="hidden md:table-cell">{fechaCorta(f.vigenteHasta)}</TableCell>
                  <TableCell className="text-right num">{formatCOP(f.total)}</TableCell>
                  <TableCell><Badge className={e.tono}>{e.texto}</Badge></TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" aria-label={`Imprimir cotización ${f.nro}`} onClick={() => window.open(`/cotizacion/${f.id}?auto=1`, "_blank", "width=900,height=700")}><Printer /></Button>
                      {abierta && <Button asChild variant="ghost" size="icon" aria-label={`Vender cotización ${f.nro}`}><Link href={`/ventas/nueva?cotizacion=${f.id}`}><ShoppingCart className="text-success" /></Link></Button>}
                      {abierta && <Button variant="ghost" size="icon" aria-label={`Cancelar cotización ${f.nro}`} onClick={() => cancelar(f)}><XCircle className="text-destructive" /></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {lista.datos && items.length === 0 && (
          <div className="grid place-items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary"><FileText className="size-7" /></div>
            <p className="font-display text-lg font-bold">No hay cotizaciones</p>
            <p className="max-w-sm text-sm text-muted-foreground">Crea la primera, por ejemplo la lista de útiles de un colegio.</p>
          </div>
        )}
      </div>
      {nueva && <CotizacionDialog onCerrar={() => setNueva(false)} onGuardado={(id) => { lista.recargar(); window.open(`/cotizacion/${id}`, "_blank"); }} />}
    </div>
  );
}
