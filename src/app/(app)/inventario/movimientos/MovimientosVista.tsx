"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, ClipboardList, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { llamarApi } from "@/lib/cliente";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ETIQUETA_MOTIVO } from "@/modules/inventario/schema";
import { AjusteDialog } from "./AjusteDialog";

const PAGE_SIZE = 25;

type Movimiento = {
  id: number; fecha: string; tipo: "ENTRADA" | "SALIDA"; motivo: string; cantidad: number; costoUnitario: number;
  observacion: string | null; product: { id: number; nombre: string; sku: string | null; unidad: string }; user: { nombre: string };
};

export function MovimientosVista({ productoInicial }: { productoInicial: { id: number; nombre: string } | null }) {
  const router = useRouter();
  const [producto, setProducto] = useState(productoInicial);
  const [q, setQ] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [motivo, setMotivo] = useState("todos");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [page, setPage] = useState(1);
  const [datos, setDatos] = useState<{ items: Movimiento[]; total: number } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const [ajuste, setAjuste] = useState(false);

  useEffect(() => {
    const t = setTimeout(
      async () => {
        setCargando(true);
        const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
        if (producto) p.set("productId", String(producto.id));
        if (q.trim()) p.set("q", q.trim());
        if (tipo !== "todos") p.set("tipo", tipo);
        if (motivo !== "todos") p.set("motivo", motivo);
        if (desde) p.set("desde", desde);
        if (hasta) p.set("hasta", hasta);
        try {
          const res = await llamarApi(`/api/inventory/movements?${p}`);
          if (res.ok) setDatos(await res.json());
          else toast.error((await res.json().catch(() => ({}))).error ?? "No se pudo cargar el historial");
        } catch {
          toast.error("No hay conexión con el servidor");
        } finally {
          setCargando(false);
        }
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [producto, q, tipo, motivo, desde, hasta, page, version]);

  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const hayFiltros = producto || q || tipo !== "todos" || motivo !== "todos" || desde || hasta;
  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Movimientos de inventario</h1>
          <p className="text-muted-foreground">Cada entrada y salida de mercancía, con quién la hizo y por qué.</p>
        </div>
        <Button onClick={() => setAjuste(true)}>
          <Plus /> Registrar ajuste
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {producto && (
          <span className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
            {producto.nombre}
            <button type="button" aria-label="Quitar filtro de producto" onClick={() => filtrar(() => { setProducto(null); router.replace("/inventario/movimientos"); })}>
              <X className="size-4" />
            </button>
          </span>
        )}
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => filtrar(() => setQ(e.target.value))} placeholder="Buscar producto por nombre, SKU o código…" className="h-10 bg-card pl-9" />
        </div>
        <Select value={tipo} onValueChange={(v) => filtrar(() => setTipo(v))}>
          <SelectTrigger className="w-36 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Entradas y salidas</SelectItem>
            <SelectItem value="ENTRADA">Solo entradas</SelectItem>
            <SelectItem value="SALIDA">Solo salidas</SelectItem>
          </SelectContent>
        </Select>
        <Select value={motivo} onValueChange={(v) => filtrar(() => setMotivo(v))}>
          <SelectTrigger className="w-52 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los motivos</SelectItem>
            {Object.entries(ETIQUETA_MOTIVO).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Desde <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => filtrar(() => setDesde(e.target.value))} className="h-10 w-40 bg-card" />
        </label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Hasta <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => filtrar(() => setHasta(e.target.value))} className="h-10 w-40 bg-card" />
        </label>
        {hayFiltros && (
          <Button variant="ghost" size="sm" onClick={() => filtrar(() => { setProducto(null); setQ(""); setTipo("todos"); setMotivo("todos"); setDesde(""); setHasta(""); })}>
            Limpiar filtros
          </Button>
        )}
      </div>

      <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm transition-opacity", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead className="text-right">Cantidad</TableHead>
              <TableHead className="hidden text-right lg:table-cell">Costo unit.</TableHead>
              <TableHead className="hidden md:table-cell">Registró</TableHead>
              <TableHead className="hidden xl:table-cell">Observación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((m) => {
              const entrada = m.tipo === "ENTRADA";
              return (
                <TableRow key={m.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {new Date(m.fecha).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{m.product.nombre}</p>
                    {m.product.sku && <p className="text-xs text-muted-foreground">{m.product.sku}</p>}
                  </TableCell>
                  <TableCell>
                    <Badge className={entrada ? "bg-mint/25 text-success hover:bg-mint/25" : "bg-coral/20 text-destructive hover:bg-coral/20"}>
                      {entrada ? <ArrowUpRight className="mr-1 size-3" /> : <ArrowDownRight className="mr-1 size-3" />}
                      {ETIQUETA_MOTIVO[m.motivo] ?? m.motivo}
                    </Badge>
                  </TableCell>
                  <TableCell className={cn("text-right font-semibold", entrada ? "text-success" : "text-destructive")}>
                    {entrada ? "+" : "−"}{m.cantidad}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">{m.product.unidad}</span>
                  </TableCell>
                  <TableCell className="hidden text-right text-muted-foreground lg:table-cell">{formatCOP(m.costoUnitario)}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{m.user.nombre}</TableCell>
                  <TableCell className="hidden max-w-64 truncate text-muted-foreground xl:table-cell" title={m.observacion ?? ""}>{m.observacion ?? "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {datos && total === 0 && (
          <div className="grid place-items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary"><ClipboardList className="size-7" /></div>
            <p className="font-display text-lg font-bold">No hay movimientos con esos filtros</p>
            <p className="max-w-sm text-sm text-muted-foreground">Prueba ampliando el rango de fechas o quitando algún filtro.</p>
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total.toLocaleString("es-CO")} movimientos</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Página anterior"><ChevronLeft /></Button>
            <span>Página {page.toLocaleString("es-CO")} de {paginas.toLocaleString("es-CO")}</span>
            <Button variant="outline" size="icon" disabled={page >= paginas} onClick={() => setPage(page + 1)} aria-label="Página siguiente"><ChevronRight /></Button>
          </div>
        </div>
      )}

      {ajuste && (
        <AjusteDialog
          productoInicial={producto}
          onCerrar={() => setAjuste(false)}
          onRegistrado={() => { setVersion((v) => v + 1); router.refresh(); }}
        />
      )}
    </div>
  );
}
