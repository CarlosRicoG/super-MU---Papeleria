"use client";

import { Fragment, useState } from "react";
import { ChevronDown, Search, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { Paginacion } from "@/components/comunes/Paginacion";
import { fechaHora } from "@/lib/fechas";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 30;

const ETIQUETA_ACCION: Record<string, string> = {
  LOGIN: "Inició sesión", LOGIN_FALLIDO: "Intento de ingreso fallido", CUENTA_BLOQUEADA: "Cuenta bloqueada por intentos", PASSWORD_CAMBIADA: "Cambió su contraseña", RESPALDO_DESCARGADO: "Descargó un respaldo", VENTA_CREADA: "Venta registrada", VENTA_ANULADA: "Venta anulada", DEVOLUCION_REGISTRADA: "Devolución de cliente",
  COMPRA_CONFIRMADA: "Compra registrada", COMPRA_ABONO: "Abono a compra", COMPRA_ANULADA: "Compra anulada",
  CAJA_ABIERTA: "Caja abierta", CAJA_CERRADA: "Caja cerrada", CAJA_MOVIMIENTO: "Movimiento de caja",
  GASTO_CREADO: "Gasto registrado", GASTO_ELIMINADO: "Gasto eliminado", AJUSTE_INVENTARIO: "Ajuste de inventario",
  PRODUCTO_CREADO: "Producto creado", PRODUCTO_ACTUALIZADO: "Producto editado", PRODUCTOS_IMPORTADOS: "Importación de productos",
  CATEGORIA_CREADA: "Categoría creada", CATEGORIA_ACTUALIZADA: "Categoría editada",
  PROVEEDOR_CREADO: "Proveedor creado", PROVEEDOR_ACTUALIZADO: "Proveedor editado",
  USUARIO_CREADO: "Usuario creado", USUARIO_ACTUALIZADO: "Usuario editado",
};
const ETIQUETA_ENTIDAD: Record<string, string> = {
  Sale: "Venta", Purchase: "Compra", Product: "Producto", Category: "Categoría", Supplier: "Proveedor", User: "Usuario", CashSession: "Caja", CashEntry: "Gasto / movimiento",
};
const humanizar = (a: string) => ETIQUETA_ACCION[a] ?? a.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const esDinero = /(total|valor|monto|reembolso|esperado|contado|pagado|diferencia|saldo)/i;

function colorAccion(a: string) {
  if (/(ANULAD|ELIMINAD)/.test(a)) return "tone-danger";
  if (/(CREAD|CONFIRMAD|ABIERTA|IMPORTAD)/.test(a)) return "tone-success";
  if (/(CERRADA|ABONO|DEVOLUCION|AJUSTE)/.test(a)) return "tone-warning";
  return "";
}

function valorLegible(clave: string, v: unknown): string {
  if (typeof v === "number") return esDinero.test(clave) ? formatCOP(v) : v.toLocaleString("es-CO");
  if (typeof v === "boolean") return v ? "sí" : "no";
  if (v === null || v === undefined) return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

type Registro = { id: number; fecha: string; accion: string; entidad: string; entidadId: number | null; detalle: unknown; user: { nombre: string } | null };
type Datos = { items: Registro[]; total: number; acciones: string[]; entidades: string[]; usuarios: { id: number; nombre: string }[] };

export function AuditoriaVista() {
  const [q, setQ] = useState("");
  const [accion, setAccion] = useState("todas");
  const [entidad, setEntidad] = useState("todas");
  const [usuario, setUsuario] = useState("todos");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [page, setPage] = useState(1);
  const [abierto, setAbierto] = useState<number | null>(null);

  const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q.trim()) p.set("q", q.trim());
  if (accion !== "todas") p.set("accion", accion);
  if (entidad !== "todas") p.set("entidad", entidad);
  if (usuario !== "todos") p.set("userId", usuario);
  if (desde) p.set("desde", desde);
  if (hasta) p.set("hasta", hasta);
  const { datos, cargando } = useLista<Datos>(`/api/audit?${p}`, q ? 250 : 0);
  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const hayFiltros = Boolean(q || desde || hasta || accion !== "todas" || entidad !== "todas" || usuario !== "todos");
  const limpiar = () => {
    setQ(""); setAccion("todas"); setEntidad("todas"); setUsuario("todos"); setDesde(""); setHasta(""); setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Auditoría</h1>
        <p className="text-muted-foreground">Quién hizo qué y cuándo: ventas, compras, ajustes, devoluciones, caja, gastos y cambios.</p>
      </div>

      <div className="barra-filtros">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => filtrar(() => setQ(e.target.value))} placeholder="Buscar en las acciones y sus detalles…" className="h-10 bg-card pl-9" />
        </div>
        <Select value={accion} onValueChange={(v) => filtrar(() => setAccion(v))}>
          <SelectTrigger className="w-52 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas las acciones</SelectItem>
            {datos?.acciones.map((a) => <SelectItem key={a} value={a}>{humanizar(a)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={entidad} onValueChange={(v) => filtrar(() => setEntidad(v))}>
          <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todo</SelectItem>
            {datos?.entidades.map((e) => <SelectItem key={e} value={e}>{ETIQUETA_ENTIDAD[e] ?? e}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={usuario} onValueChange={(v) => filtrar(() => setUsuario(v))}>
          <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los usuarios</SelectItem>
            {datos?.usuarios.map((u) => <SelectItem key={u.id} value={String(u.id)}>{u.nombre}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Desde <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => filtrar(() => setDesde(e.target.value))} className="h-10 w-40 bg-card" /></label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">Hasta <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => filtrar(() => setHasta(e.target.value))} className="h-10 w-40 bg-card" /></label>
        {hayFiltros && (
          <Button variant="ghost" size="sm" onClick={limpiar} className="gap-1.5 text-muted-foreground">
            <X className="size-4" /> Limpiar filtros
          </Button>
        )}
      </div>

      <div className={cn("tabla-card", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cuándo</TableHead>
              <TableHead>Quién</TableHead>
              <TableHead>Qué hizo</TableHead>
              <TableHead className="hidden lg:table-cell">Sobre</TableHead>
              <TableHead className="hidden xl:table-cell">Detalle</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((r) => {
              const det = r.detalle && typeof r.detalle === "object" ? (r.detalle as Record<string, unknown>) : null;
              const resumen = det ? Object.entries(det).filter(([, v]) => v !== undefined && v !== null).slice(0, 3) : [];
              const expandible = r.detalle !== null;
              return (
                <Fragment key={r.id}>
                  <TableRow className={cn(expandible && "cursor-pointer")} onClick={() => expandible && setAbierto(abierto === r.id ? null : r.id)}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{fechaHora(r.fecha)}</TableCell>
                    <TableCell>{r.user?.nombre ?? <span className="text-muted-foreground">Sistema</span>}</TableCell>
                    <TableCell><Badge variant="secondary" className={colorAccion(r.accion)}>{humanizar(r.accion)}</Badge></TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{ETIQUETA_ENTIDAD[r.entidad] ?? r.entidad}{r.entidadId ? ` #${r.entidadId}` : ""}</TableCell>
                    <TableCell className="hidden max-w-80 truncate text-xs text-muted-foreground xl:table-cell">
                      {resumen.map(([k, v]) => `${k}: ${valorLegible(k, v)}`).join(" · ") || (typeof r.detalle === "string" ? r.detalle : "")}
                    </TableCell>
                    <TableCell>{expandible && <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", abierto === r.id && "rotate-180")} />}</TableCell>
                  </TableRow>
                  {abierto === r.id && (
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableCell colSpan={6}>
                        {det ? (
                          <dl className="grid gap-x-8 gap-y-1.5 py-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
                            {Object.entries(det).map(([k, v]) => (
                              <div key={k} className="flex gap-2"><dt className="text-muted-foreground">{k}:</dt><dd className="min-w-0 break-words font-medium">{valorLegible(k, v)}</dd></div>
                            ))}
                          </dl>
                        ) : <p className="py-1 text-sm">{String(r.detalle)}</p>}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
        {datos && datos.total === 0 && <EstadoVacio Icon={ShieldCheck} titulo="No hay registros con esos filtros" texto="Amplía el rango de fechas o quita algún filtro." />}
      </div>
      <Paginacion page={page} total={datos?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} singular="registro" plural="registros" />
    </div>
  );
}
