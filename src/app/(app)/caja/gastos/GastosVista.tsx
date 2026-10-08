"use client";

import { useState } from "react";
import { Plus, Receipt, Search, Tag, Trash2, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { Paginacion } from "@/components/comunes/Paginacion";
import { TarjetaCifra } from "@/components/comunes/TarjetaCifra";
import { llamarApi } from "@/lib/cliente";
import { PRESETS_PERIODO, fechaCorta, primerDiaDelMes, aFechaIso, rangoPreset } from "@/lib/fechas";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { CATEGORIAS_GASTO } from "@/modules/caja/schema";
import { GastoDialog } from "./GastoDialog";

const PAGE_SIZE = 15;
type Gasto = { id: number; fecha: string; concepto: string; categoria: string | null; valor: number; metodoPago: string; sessionId: number | null; user: { nombre: string } };
type Datos = { items: Gasto[]; total: number; totalValor: number; porCategoria: { categoria: string; total: number; cantidad: number }[] };

export function GastosVista() {
  const [q, setQ] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [desde, setDesde] = useState(primerDiaDelMes());
  const [hasta, setHasta] = useState(aFechaIso(new Date()));
  const [page, setPage] = useState(1);
  const [nuevo, setNuevo] = useState(false);
  const [borrar, setBorrar] = useState<Gasto | null>(null);

  const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q.trim()) p.set("q", q.trim());
  if (categoria !== "todas") p.set("categoria", categoria);
  if (desde) p.set("desde", desde);
  if (hasta) p.set("hasta", hasta);
  const { datos, cargando, recargar } = useLista<Datos>(`/api/expenses?${p}`, q ? 250 : 0);

  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const max = Math.max(...(datos?.porCategoria.map((c) => c.total) ?? [1]), 1);
  const mayor = datos?.porCategoria[0];

  async function eliminar() {
    if (!borrar) return;
    const res = await llamarApi(`/api/expenses/${borrar.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return void toast.error(data.error ?? "No se pudo eliminar el gasto");
    toast.success("Gasto eliminado");
    setBorrar(null);
    recargar();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Gastos</h1>
          <p className="text-muted-foreground">Todo lo que se paga para que el negocio funcione.</p>
        </div>
        <Button onClick={() => setNuevo(true)}><Plus /> Registrar gasto</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <TarjetaCifra titulo="Gastos del período" valor={formatCOP(datos?.totalValor ?? 0)} Icon={TrendingDown} tono="bg-coral/20 text-destructive" />
        <TarjetaCifra titulo="Cantidad de gastos" valor={(datos?.total ?? 0).toLocaleString("es-CO")} Icon={Receipt} tono="bg-secondary text-primary" />
        <TarjetaCifra titulo="Categoría más pesada" valor={mayor?.categoria ?? "—"} detalle={mayor ? formatCOP(mayor.total) : undefined} Icon={Tag} tono="bg-accent/35 text-warning" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS_PERIODO.map((pr) => (
          <Button key={pr.id} variant="outline" size="sm" onClick={() => filtrar(() => { const r = rangoPreset(pr.id); setDesde(r.desde); setHasta(r.hasta); })}>
            {pr.etiqueta}
          </Button>
        ))}
        <label className="ml-2 flex items-center gap-2 text-sm text-muted-foreground">Desde <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => filtrar(() => setDesde(e.target.value))} className="h-9 w-40 bg-card" /></label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Hasta <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => filtrar(() => setHasta(e.target.value))} className="h-9 w-40 bg-card" /></label>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="rounded-2xl xl:col-span-1">
          <CardContent className="p-5">
            <h3 className="mb-4 font-bold">Por categoría</h3>
            {!datos || datos.porCategoria.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay gastos en este período.</p>
            ) : (
              <ul className="space-y-3.5">
                {datos.porCategoria.map((c) => (
                  <li key={c.categoria}>
                    <div className="flex justify-between text-sm">
                      <button type="button" className="font-medium hover:text-primary hover:underline" onClick={() => filtrar(() => setCategoria(c.categoria))}>{c.categoria}</button>
                      <span className="font-semibold">{formatCOP(c.total)}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary/75" style={{ width: `${(c.total / max) * 100}%` }} /></div>
                    <p className="mt-1 text-xs text-muted-foreground">{c.cantidad} {c.cantidad === 1 ? "gasto" : "gastos"}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 xl:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => filtrar(() => setQ(e.target.value))} placeholder="Buscar por concepto…" className="h-10 bg-card pl-9" />
            </div>
            <Select value={categoria} onValueChange={(v) => filtrar(() => setCategoria(v))}>
              <SelectTrigger className="w-48 bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas las categorías</SelectItem>
                {CATEGORIAS_GASTO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm transition-opacity", cargando && "opacity-60")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Concepto</TableHead>
                  <TableHead className="hidden md:table-cell">Pagado con</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {datos?.items.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{fechaCorta(g.fecha)}</TableCell>
                    <TableCell>
                      <p className="font-medium">{g.concepto}</p>
                      <p className="text-xs text-muted-foreground">{g.categoria ?? "Sin categoría"} · {g.user.nombre}</p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell"><Badge variant="secondary">{ETIQUETA_METODO[g.metodoPago] ?? g.metodoPago}</Badge></TableCell>
                    <TableCell className="text-right font-semibold text-destructive">{formatCOP(g.valor)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => setBorrar(g)} aria-label={`Eliminar gasto ${g.concepto}`}><Trash2 /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {datos && datos.total === 0 && <EstadoVacio Icon={Receipt} titulo="No hay gastos con esos filtros" texto="Cambia el período o la categoría, o registra un gasto nuevo." />}
          </div>
          <Paginacion page={page} total={datos?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} singular="gasto" plural="gastos" />
        </div>
      </div>

      {nuevo && <GastoDialog onCerrar={() => setNuevo(false)} onGuardado={recargar} />}
      {borrar && (
        <Dialog open onOpenChange={(a) => !a && setBorrar(null)}>
          <DialogContent className="rounded-2xl sm:max-w-md">
            <DialogHeader>
              <DialogTitle>¿Eliminar este gasto?</DialogTitle>
              <DialogDescription>
                {borrar.concepto} · {formatCOP(borrar.valor)}. Si era en efectivo, ese dinero vuelve a contar en la caja abierta. Quedará registrado en la auditoría.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setBorrar(null)}>Cancelar</Button>
              <Button variant="destructive" onClick={eliminar}>Eliminar gasto</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
