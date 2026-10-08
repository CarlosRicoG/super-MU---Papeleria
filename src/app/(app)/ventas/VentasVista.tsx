"use client";

import { useState } from "react";
import Link from "next/link";
import { PiggyBank, Plus, Receipt, Search, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { Paginacion } from "@/components/comunes/Paginacion";
import { TarjetaCifra } from "@/components/comunes/TarjetaCifra";
import { PRESETS_PERIODO, aFechaIso, fechaHora, rangoPreset } from "@/lib/fechas";
import { ETIQUETA_METODO, METODOS_PAGO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { VentaDetalleDialog } from "./VentaDetalleDialog";

const PAGE_SIZE = 20;
type Fila = { id: number; nro: number; fecha: string; total: number; estado: string; user: { nombre: string }; pagos: { metodo: string; valor: number }[]; _count: { items: number } };
type Datos = { items: Fila[]; total: number; totalVendido: number; gananciaTotal: number };

export function VentasVista({ puedeAnular }: { puedeAnular: boolean }) {
  const hoy = aFechaIso(new Date());
  const [q, setQ] = useState("");
  const [metodo, setMetodo] = useState("todos");
  const [estado, setEstado] = useState("todos");
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [page, setPage] = useState(1);
  const [detalleId, setDetalleId] = useState<number | null>(null);

  const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q.trim()) p.set("q", q.trim());
  if (metodo !== "todos") p.set("metodo", metodo);
  if (estado !== "todos") p.set("estado", estado);
  if (desde) p.set("desde", desde);
  if (hasta) p.set("hasta", hasta);
  const { datos, cargando, recargar } = useLista<Datos>(`/api/sales?${p}`, q ? 250 : 0);
  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Historial de ventas</h1>
          <p className="text-muted-foreground">Cada venta, con su ticket, y la posibilidad de anularla o registrar una devolución.</p>
        </div>
        <Button asChild><Link href="/ventas/nueva"><Plus /> Nueva venta</Link></Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <TarjetaCifra titulo="Vendido en el período" valor={formatCOP(datos?.totalVendido ?? 0)} detalle="Sin contar anuladas" Icon={ShoppingBag} tono="bg-secondary text-primary" />
        <TarjetaCifra titulo="Ganancia" valor={formatCOP(datos?.gananciaTotal ?? 0)} Icon={PiggyBank} tono="bg-mint/25 text-success" />
        <TarjetaCifra titulo="Ventas encontradas" valor={(datos?.total ?? 0).toLocaleString("es-CO")} Icon={Receipt} tono="bg-accent/35 text-warning" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS_PERIODO.map((pr) => (
          <Button key={pr.id} variant="outline" size="sm" onClick={() => filtrar(() => { const r = rangoPreset(pr.id); setDesde(r.desde); setHasta(r.hasta); })}>{pr.etiqueta}</Button>
        ))}
        <label className="ml-2 flex items-center gap-2 text-sm text-muted-foreground">Desde <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => filtrar(() => setDesde(e.target.value))} className="h-9 w-40 bg-card" /></label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Hasta <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => filtrar(() => setHasta(e.target.value))} className="h-9 w-40 bg-card" /></label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-56">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => filtrar(() => setQ(e.target.value.replace(/\D/g, "")))} inputMode="numeric" placeholder="N° de venta…" className="h-10 bg-card pl-9" />
        </div>
        <Select value={metodo} onValueChange={(v) => filtrar(() => setMetodo(v))}>
          <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los métodos</SelectItem>
            {METODOS_PAGO.map((m) => <SelectItem key={m} value={m}>{ETIQUETA_METODO[m]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={estado} onValueChange={(v) => filtrar(() => setEstado(v))}>
          <SelectTrigger className="w-40 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas</SelectItem>
            <SelectItem value="COMPLETADA">Completadas</SelectItem>
            <SelectItem value="ANULADA">Anuladas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm transition-opacity", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N°</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead className="hidden lg:table-cell">Atendió</TableHead>
              <TableHead className="hidden md:table-cell">Pago</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Líneas</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((v) => (
              <TableRow key={v.id} className={cn("cursor-pointer", v.estado === "ANULADA" && "opacity-60")} onClick={() => setDetalleId(v.id)}>
                <TableCell className="font-semibold">#{v.nro}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{fechaHora(v.fecha)}</TableCell>
                <TableCell className="hidden text-muted-foreground lg:table-cell">{v.user.nombre}</TableCell>
                <TableCell className="hidden md:table-cell">
                  <div className="flex flex-wrap gap-1">{[...new Set(v.pagos.map((x) => x.metodo))].map((m) => <Badge key={m} variant="secondary">{ETIQUETA_METODO[m] ?? m}</Badge>)}</div>
                </TableCell>
                <TableCell className="hidden text-right text-muted-foreground sm:table-cell">{v._count.items}</TableCell>
                <TableCell className="text-right font-semibold">{formatCOP(v.total)}</TableCell>
                <TableCell>{v.estado === "ANULADA" ? <Badge className="bg-coral/25 text-destructive hover:bg-coral/25">Anulada</Badge> : <Badge className="bg-mint/25 text-success hover:bg-mint/25">Completada</Badge>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {datos && datos.total === 0 && <EstadoVacio Icon={Receipt} titulo="No hay ventas con esos filtros" texto="Prueba con otro rango de fechas." />}
      </div>
      <Paginacion page={page} total={datos?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} singular="venta" plural="ventas" />

      {detalleId !== null && <VentaDetalleDialog id={detalleId} puedeAnular={puedeAnular} onCerrar={() => setDetalleId(null)} onCambio={recargar} />}
    </div>
  );
}
