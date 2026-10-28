"use client";

import { useQDeUrl } from "@/lib/use-q-param";
import { useState } from "react";
import Link from "next/link";
import { Plus, Search, ShoppingCart, Truck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { Paginacion } from "@/components/comunes/Paginacion";
import { TarjetaCifra } from "@/components/comunes/TarjetaCifra";
import { fechaCorta } from "@/lib/fechas";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { CompraDetalleDialog } from "./CompraDetalleDialog";
import { EstadoPagoBadge } from "./EstadoPagoBadge";

const PAGE_SIZE = 15;
export type CompraFila = {
  id: number; fecha: string; nroFactura: string | null; total: number; pagado: number; estadoPago: string; estado: string;
  supplier: { id: number; nombre: string }; _count: { items: number };
};

export function ComprasVista({ deuda }: { deuda: { activos: number; saldoPendiente: number; proveedoresConSaldo: number } }) {
  const [q, setQ] = useState("");
  useQDeUrl(setQ);
  const [proveedor, setProveedor] = useState("todos");
  const [estadoPago, setEstadoPago] = useState("todos");
  const [estado, setEstado] = useState("todos");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [page, setPage] = useState(1);
  const [detalleId, setDetalleId] = useState<number | null>(null);

  const proveedores = useLista<{ items: { id: number; nombre: string }[] }>("/api/suppliers?estado=todos&pageSize=100").datos?.items ?? [];
  const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q.trim()) p.set("q", q.trim());
  if (proveedor !== "todos") p.set("supplierId", proveedor);
  if (estadoPago !== "todos") p.set("estadoPago", estadoPago);
  if (estado !== "todos") p.set("estado", estado);
  if (desde) p.set("desde", desde);
  if (hasta) p.set("hasta", hasta);
  const { datos, cargando, recargar } = useLista<{ items: CompraFila[]; total: number }>(`/api/purchases?${p}`, q ? 250 : 0);
  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Compras</h1>
          <p className="text-muted-foreground">Lo que le compras a tus proveedores y lo que todavía les debes.</p>
        </div>
        <Button asChild><Link href="/compras/nueva"><Plus /> Nueva compra</Link></Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <TarjetaCifra titulo="Deuda con proveedores" valor={formatCOP(deuda.saldoPendiente)} Icon={Wallet} tono="bg-accent/35 text-warning" />
        <TarjetaCifra titulo="Proveedores con saldo" valor={String(deuda.proveedoresConSaldo)} Icon={Truck} tono="bg-coral/20 text-destructive" />
        <TarjetaCifra titulo="Compras encontradas" valor={(datos?.total ?? 0).toLocaleString("es-CO")} Icon={ShoppingCart} tono="bg-secondary text-primary" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => filtrar(() => setQ(e.target.value))} placeholder="Buscar por factura o proveedor…" className="h-10 bg-card pl-9" />
        </div>
        <Select value={proveedor} onValueChange={(v) => filtrar(() => setProveedor(v))}>
          <SelectTrigger className="w-52 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los proveedores</SelectItem>
            {proveedores.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.nombre}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={estadoPago} onValueChange={(v) => filtrar(() => setEstadoPago(v))}>
          <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los pagos</SelectItem>
            <SelectItem value="PENDIENTE">Pendientes</SelectItem>
            <SelectItem value="PARCIAL">Con abono</SelectItem>
            <SelectItem value="PAGADA">Pagadas</SelectItem>
          </SelectContent>
        </Select>
        <Select value={estado} onValueChange={(v) => filtrar(() => setEstado(v))}>
          <SelectTrigger className="w-40 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas</SelectItem>
            <SelectItem value="CONFIRMADA">Confirmadas</SelectItem>
            <SelectItem value="ANULADA">Anuladas</SelectItem>
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Desde <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => filtrar(() => setDesde(e.target.value))} className="h-10 w-40 bg-card" /></label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Hasta <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => filtrar(() => setHasta(e.target.value))} className="h-10 w-40 bg-card" /></label>
      </div>

      <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm transition-opacity", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead className="hidden md:table-cell">Factura</TableHead>
              <TableHead className="hidden text-right lg:table-cell">Líneas</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Pago</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((c) => (
              <TableRow key={c.id} className={cn("cursor-pointer", c.estado === "ANULADA" && "opacity-60")} onClick={() => setDetalleId(c.id)}>
                <TableCell className="whitespace-nowrap text-muted-foreground">{fechaCorta(c.fecha)}</TableCell>
                <TableCell className="font-medium">{c.supplier.nombre}</TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{c.nroFactura ?? `Compra #${c.id}`}</TableCell>
                <TableCell className="hidden text-right text-muted-foreground lg:table-cell">{c._count.items}</TableCell>
                <TableCell className="text-right font-semibold">{formatCOP(c.total)}</TableCell>
                <TableCell><EstadoPagoBadge c={c} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {datos && datos.total === 0 && <EstadoVacio Icon={ShoppingCart} titulo="No hay compras con esos filtros" texto="Registra una compra nueva o cambia los filtros." />}
      </div>
      <Paginacion page={page} total={datos?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} singular="compra" plural="compras" />

      {detalleId !== null && <CompraDetalleDialog id={detalleId} onCerrar={() => setDetalleId(null)} onCambio={recargar} />}
    </div>
  );
}
