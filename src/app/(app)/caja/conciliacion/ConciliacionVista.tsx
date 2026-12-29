"use client";

import { useState } from "react";
import { CheckCircle2, Scale } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { aFechaIso } from "@/lib/fechas";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";

type Fila = { metodo: string; movimientos: number; ventas: number; abonos: number; devoluciones: number; gastos: number; neto: number };

/** Compara lo que el sistema registró por Nequi, Daviplata, transferencia y tarjeta con lo que dice el extracto. No guarda nada. */
export function ConciliacionVista() {
  const hoy = aFechaIso(new Date());
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [banco, setBanco] = useState<Record<string, string>>({});
  const valido = desde !== "" && hasta !== "" && desde <= hasta;
  const lista = useLista<{ filas: Fila[]; neto: number }>(valido ? `/api/cash/reconciliation?desde=${desde}&hasta=${hasta}` : null);
  const filas = lista.datos?.filas ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Conciliación de pagos digitales</h1>
        <p className="text-muted-foreground">Lo que el sistema registró por cada medio, para comparar con el extracto de tu banco o billetera. El efectivo se cuadra en el cierre de caja.</p>
      </div>

      <div className="barra-filtros">
        <label className="flex items-center gap-2 text-sm">Desde <Input type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} className="h-10 w-40 bg-card" /></label>
        <label className="flex items-center gap-2 text-sm">Hasta <Input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} className="h-10 w-40 bg-card" /></label>
      </div>

      <div className="tabla-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Medio</TableHead>
              <TableHead className="hidden text-right md:table-cell">Ventas</TableHead>
              <TableHead className="hidden text-right md:table-cell">Abonos</TableHead>
              <TableHead className="hidden text-right lg:table-cell">Devoluciones</TableHead>
              <TableHead className="hidden text-right lg:table-cell">Gastos</TableHead>
              <TableHead className="text-right">Según el sistema</TableHead>
              <TableHead className="w-40 text-right">Según el banco</TableHead>
              <TableHead className="text-right">Diferencia</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((f) => {
              const escrito = banco[f.metodo];
              const dif = escrito === undefined || escrito === "" ? null : Number(escrito) - f.neto;
              return (
                <TableRow key={f.metodo}>
                  <TableCell className="font-medium">{ETIQUETA_METODO[f.metodo] ?? f.metodo}<span className="ml-2 text-xs text-muted-foreground">{f.movimientos} mov.</span></TableCell>
                  <TableCell className="hidden text-right md:table-cell">{formatCOP(f.ventas)}</TableCell>
                  <TableCell className="hidden text-right md:table-cell">{formatCOP(f.abonos)}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground lg:table-cell">{f.devoluciones ? `-${formatCOP(f.devoluciones)}` : "—"}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground lg:table-cell">{f.gastos ? `-${formatCOP(f.gastos)}` : "—"}</TableCell>
                  <TableCell className="num text-right font-bold">{formatCOP(f.neto)}</TableCell>
                  <TableCell className="text-right"><Input type="number" step={100} value={escrito ?? ""} onChange={(e) => setBanco((b) => ({ ...b, [f.metodo]: e.target.value }))} placeholder="Del extracto" aria-label={`Según el banco: ${ETIQUETA_METODO[f.metodo] ?? f.metodo}`} className="ml-auto h-9 w-36 text-right" /></TableCell>
                  <TableCell className={cn("num text-right font-bold", dif === null ? "text-muted-foreground" : dif === 0 ? "text-success" : "text-destructive")}>
                    {dif === null ? "—" : dif === 0 ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="size-4" /> Cuadra</span> : `${dif > 0 ? "+" : "−"}${formatCOP(Math.abs(dif))}`}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {!lista.datos && valido && <p className="px-6 py-10 text-center text-sm text-muted-foreground">Cargando…</p>}
        {!valido && <div className="grid place-items-center gap-2 px-6 py-10 text-center"><Scale className="size-7 text-primary" /><p className="text-sm text-muted-foreground">Elige un rango de fechas válido.</p></div>}
      </div>
      <p className="text-xs text-muted-foreground">Una diferencia positiva significa que el banco tiene más de lo que registró el sistema (por ejemplo, un pago que no se anotó); negativa, que falta plata por llegar o hay un registro de más.</p>
    </div>
  );
}
