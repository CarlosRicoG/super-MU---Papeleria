"use client";

import { useState } from "react";
import { Loader2, LockKeyhole, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { Paginacion } from "@/components/comunes/Paginacion";
import { fechaHora } from "@/lib/fechas";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { DiferenciaBadge, type ResumenCaja } from "../CajaVista";

const PAGE_SIZE = 15;
type Sesion = { id: number; abiertaEn: string; cerradaEn: string | null; montoInicial: number; efectivoEsperado: number | null; efectivoContado: number | null; diferencia: number | null; estado: string; user: { nombre: string } };

export function CierresVista() {
  const [estado, setEstado] = useState("todos");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [page, setPage] = useState(1);
  const [detalleId, setDetalleId] = useState<number | null>(null);

  const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (estado !== "todos") p.set("estado", estado);
  if (desde) p.set("desde", desde);
  if (hasta) p.set("hasta", hasta);
  const { datos, cargando } = useLista<{ items: Sesion[]; total: number }>(`/api/cash/sessions?${p}`);
  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Cierres de caja</h1>
        <p className="text-muted-foreground">El historial de cada turno: cuánto había que tener, cuánto se contó y la diferencia.</p>
      </div>

      <div className="barra-filtros">
        <Select value={estado} onValueChange={(v) => filtrar(() => setEstado(v))}>
          <SelectTrigger className="w-40 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="CERRADA">Cerradas</SelectItem>
            <SelectItem value="ABIERTA">Abierta</SelectItem>
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Desde <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => filtrar(() => setDesde(e.target.value))} className="h-10 w-40 bg-card" /></label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Hasta <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => filtrar(() => setHasta(e.target.value))} className="h-10 w-40 bg-card" /></label>
      </div>

      <div className={cn("tabla-card", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Turno</TableHead>
              <TableHead className="hidden md:table-cell">Inicial</TableHead>
              <TableHead className="hidden text-right md:table-cell">Esperado</TableHead>
              <TableHead className="hidden text-right md:table-cell">Contado</TableHead>
              <TableHead>Resultado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((s) => (
              <TableRow key={s.id} className="cursor-pointer" onClick={() => setDetalleId(s.id)}>
                <TableCell>
                  <p className="font-medium">{fechaHora(s.abiertaEn)}</p>
                  <p className="text-xs text-muted-foreground">{s.user.nombre}{s.cerradaEn ? ` · cerró ${fechaHora(s.cerradaEn)}` : ""}</p>
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{formatCOP(s.montoInicial)}</TableCell>
                <TableCell className="hidden text-right md:table-cell">{s.efectivoEsperado === null ? "—" : formatCOP(s.efectivoEsperado)}</TableCell>
                <TableCell className="hidden text-right md:table-cell">{s.efectivoContado === null ? "—" : formatCOP(s.efectivoContado)}</TableCell>
                <TableCell>
                  {s.estado === "ABIERTA" ? <Badge className="tone-success">Abierta</Badge> : <DiferenciaBadge diferencia={s.diferencia ?? 0} />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {datos && datos.total === 0 && <EstadoVacio Icon={LockKeyhole} titulo="No hay turnos con esos filtros" />}
      </div>
      <Paginacion page={page} total={datos?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} singular="turno" plural="turnos" />

      {detalleId !== null && <DetalleSesion id={detalleId} onCerrar={() => setDetalleId(null)} />}
    </div>
  );
}

type Detalle = {
  session: Sesion & { entries: { id: number; tipo: string; valor: number; concepto: string; categoria: string | null; metodoPago: string; fecha: string }[] };
  resumen: ResumenCaja;
};

function DetalleSesion({ id, onCerrar }: { id: number; onCerrar: () => void }) {
  const { datos } = useLista<Detalle>(`/api/cash/sessions/${id}`);
  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3 pr-8">
            <DialogTitle>Turno de caja</DialogTitle>
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => window.open(`/cierre-caja/${id}?auto=1`, "_blank", "width=420,height=700")}>
              <Printer className="size-4" /> Imprimir
            </Button>
          </div>
          <DialogDescription>{datos ? `${fechaHora(datos.session.abiertaEn)} · ${datos.session.user.nombre}` : "Cargando…"}</DialogDescription>
        </DialogHeader>
        {!datos ? (
          <div className="grid place-items-center py-12"><Loader2 className="size-7 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Inicial", datos.session.montoInicial],
                ["Ventas en efectivo", datos.resumen.efectivoVentas],
                ["Ingresos", datos.resumen.ingresos],
                ["Egresos + retiros", datos.resumen.egresos + datos.resumen.retiros],
              ].map(([t, v]) => (
                <div key={t as string} className="rounded-xl bg-secondary p-3">
                  <p className="text-xs text-muted-foreground">{t}</p>
                  <p className="truncate font-display text-lg font-bold">{formatCOP(v as number)}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
              <div><p className="text-xs text-muted-foreground">Esperado</p><p className="font-display text-xl font-bold">{formatCOP(datos.resumen.efectivoEsperado)}</p></div>
              {datos.session.estado === "CERRADA" ? (
                <>
                  <div><p className="text-xs text-muted-foreground">Contado</p><p className="font-display text-xl font-bold">{formatCOP(datos.session.efectivoContado ?? 0)}</p></div>
                  <DiferenciaBadge diferencia={datos.session.diferencia ?? 0} />
                </>
              ) : <Badge className="tone-success">Turno abierto</Badge>}
            </div>
            {datos.resumen.ventasPorMetodo.length > 0 && (
              <div>
                <h4 className="mb-2 font-bold">Ventas del turno ({datos.resumen.ventas})</h4>
                <ul className="divide-y rounded-xl border text-sm">
                  {datos.resumen.ventasPorMetodo.map((m) => <li key={m.metodo} className="flex justify-between px-3 py-2"><span>{ETIQUETA_METODO[m.metodo] ?? m.metodo}</span><b>{formatCOP(m.total)}</b></li>)}
                </ul>
              </div>
            )}
            <div>
              <h4 className="mb-2 font-bold">Movimientos ({datos.session.entries.length})</h4>
              {datos.session.entries.length === 0 ? <p className="text-sm text-muted-foreground">Sin movimientos.</p> : (
                <ul className="max-h-60 divide-y overflow-y-auto rounded-xl border text-sm">
                  {datos.session.entries.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0 truncate">{m.concepto}<span className="ml-2 text-xs text-muted-foreground">{fechaHora(m.fecha)}</span></span>
                      <b className={m.tipo === "INGRESO" ? "text-success" : "text-destructive"}>{m.tipo === "INGRESO" ? "+" : "−"}{formatCOP(m.valor)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
