"use client";

import { useState } from "react";
import { BarChart3, Boxes, Download, FileSpreadsheet, FileText, Receipt, ShoppingCart, TrendingUp, Truck, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { PRESETS_PERIODO, aFechaIso, primerDiaDelMes, rangoPreset } from "@/lib/fechas";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import type { Columna, Fila } from "@/modules/reportes/csv";

type TipoId = "ventas" | "inventario" | "compras" | "rentabilidad" | "gastos";
type Datos = { titulo: string; agrupar: string; periodo: { desde: string; hasta: string }; columnas: Columna[]; filas: Fila[]; totales: Fila | null; totalFilas: number };

const REPORTES: { id: TipoId; etiqueta: string; Icon: LucideIcon; pregunta: string; opciones: [string, string][] }[] = [
  { id: "ventas", etiqueta: "Ventas", Icon: ShoppingCart, pregunta: "¿Cuánto y qué se vendió?", opciones: [["dia", "Por día"], ["producto", "Por producto"], ["categoria", "Por categoría"], ["metodo", "Por método de pago"], ["usuario", "Por usuario"]] },
  { id: "inventario", etiqueta: "Inventario", Icon: Boxes, pregunta: "¿Qué hay y cómo se ha movido?", opciones: [["stock", "Stock actual"], ["movimientos", "Movimientos del período"]] },
  { id: "compras", etiqueta: "Compras", Icon: Truck, pregunta: "¿Cuánto compré y cuánto debo?", opciones: [["proveedor", "Por proveedor"], ["dia", "Por día"]] },
  { id: "rentabilidad", etiqueta: "Rentabilidad", Icon: TrendingUp, pregunta: "¿Cuánto gané de verdad?", opciones: [["auto", "Automático"], ["dia", "Por día"], ["mes", "Por mes"]] },
  { id: "gastos", etiqueta: "Gastos", Icon: Receipt, pregunta: "¿En qué se va la plata?", opciones: [["categoria", "Por categoría"], ["dia", "Por día"], ["metodo", "Por método de pago"]] },
];

function formato(v: string | number | null | undefined, tipo: Columna["tipo"]) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string") return v;
  if (tipo === "moneda") return formatCOP(v);
  if (tipo === "porcentaje") return `${v.toLocaleString("es-CO")}%`;
  return v.toLocaleString("es-CO");
}

export function ReportesVista({ categorias }: { categorias: { id: number; nombre: string }[] }) {
  const [tipo, setTipo] = useState<TipoId>("ventas");
  const [agrupar, setAgrupar] = useState<Record<TipoId, string>>({ ventas: "dia", inventario: "stock", compras: "proveedor", rentabilidad: "auto", gastos: "categoria" });
  const [desde, setDesde] = useState(primerDiaDelMes());
  const [hasta, setHasta] = useState(aFechaIso(new Date()));
  const [stock, setStock] = useState("todos");
  const [categoria, setCategoria] = useState("todas");
  const [verTodo, setVerTodo] = useState(false);

  const def = REPORTES.find((r) => r.id === tipo)!;
  const agr = agrupar[tipo];
  const esStock = tipo === "inventario" && agr === "stock";

  const params = new URLSearchParams({ desde, hasta });
  if (agr !== "auto") params.set("agrupar", agr);
  if (esStock && stock !== "todos") params.set("stock", stock);
  if (esStock && categoria !== "todas") params.set("categoryId", categoria);
  const base = `/api/reports/${tipo}?${params}`;
  const { datos, cargando } = useLista<Datos>(`${base}&limite=${verTodo ? 100000 : 300}`);
  const csv = `${base}&format=csv`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Reportes</h1>
          <p className="text-muted-foreground">Cinco reportes para entender el negocio. Todos se pueden bajar a Excel.</p>
        </div>
        <Button asChild variant="outline">
          <a href={`/informe?desde=${desde}&hasta=${hasta}`} target="_blank" rel="noreferrer"><FileText /> Informe ejecutivo (PDF)</a>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {REPORTES.map(({ id, etiqueta, Icon, pregunta }) => (
          <button
            key={id}
            type="button"
            onClick={() => { setTipo(id); setVerTodo(false); }}
            className={cn("flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all", tipo === id ? "border-primary bg-secondary shadow-sm" : "border-transparent bg-card hover:border-primary/40")}
          >
            <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tipo === id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}><Icon className="size-5" /></span>
            <span className="min-w-0"><span className="block font-display font-bold">{etiqueta}</span><span className="block truncate text-xs text-muted-foreground">{pregunta}</span></span>
          </button>
        ))}
      </div>

      <Card className="rounded-2xl">
        <div className="flex flex-wrap items-end gap-4 p-5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Agrupar</p>
            <Select value={agr} onValueChange={(v) => { setAgrupar((a) => ({ ...a, [tipo]: v })); setVerTodo(false); }}>
              <SelectTrigger className="w-56 bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>{def.opciones.map(([k, t]) => <SelectItem key={k} value={k}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          {esStock ? (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Estado del stock</p>
                <Select value={stock} onValueChange={(v) => { setStock(v); setVerTodo(false); }}>
                  <SelectTrigger className="w-44 bg-background"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="DISPONIBLE">Disponibles</SelectItem>
                    <SelectItem value="BAJO">Stock bajo</SelectItem>
                    <SelectItem value="AGOTADO">Agotados</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Categoría</p>
                <Select value={categoria} onValueChange={(v) => { setCategoria(v); setVerTodo(false); }}>
                  <SelectTrigger className="w-52 bg-background"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas</SelectItem>
                    {categorias.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Período</p>
              <div className="flex flex-wrap items-center gap-2">
                {PRESETS_PERIODO.map((pr) => (
                  <Button key={pr.id} variant="outline" size="sm" onClick={() => { const r = rangoPreset(pr.id); setDesde(r.desde); setHasta(r.hasta); setVerTodo(false); }}>{pr.etiqueta}</Button>
                ))}
                <Input type="date" value={desde} max={hasta} onChange={(e) => { setDesde(e.target.value); setVerTodo(false); }} className="h-9 w-40 bg-background" aria-label="Desde" />
                <span className="text-muted-foreground">—</span>
                <Input type="date" value={hasta} min={desde} onChange={(e) => { setHasta(e.target.value); setVerTodo(false); }} className="h-9 w-40 bg-background" aria-label="Hasta" />
              </div>
            </div>
          )}

          <Button asChild className="ml-auto"><a href={csv} download><Download /> Exportar a Excel (CSV)</a></Button>
        </div>
      </Card>

      <Card className={cn("overflow-hidden rounded-2xl transition-opacity", cargando && "opacity-60")}>
        {datos && (
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-4">
            <h2 className="font-display text-xl font-bold">{datos.titulo}</h2>
            {!esStock && <p className="text-sm text-muted-foreground">{datos.periodo.desde} → {datos.periodo.hasta}</p>}
          </div>
        )}
        {datos && datos.filas.length === 0 ? (
          <EstadoVacio Icon={BarChart3} titulo="No hay datos en este período" texto="Prueba con otro rango de fechas." />
        ) : datos ? (
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-card shadow-[0_1px_0_var(--border)]">
                <tr>
                  {datos.columnas.map((c) => (
                    <th key={c.clave} className={cn("whitespace-nowrap px-4 py-3 font-medium text-muted-foreground", c.tipo === "texto" ? "text-left" : "text-right")}>{c.etiqueta}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {datos.filas.map((f, i) => (
                  <tr key={i} className="border-t hover:bg-muted/50">
                    {datos.columnas.map((c) => (
                      <td key={c.clave} className={cn("px-4 py-2.5", c.tipo === "texto" ? "text-left" : "text-right tabular-nums", c.tipo === "texto" && c === datos.columnas[0] && "font-medium")}>{formato(f[c.clave], c.tipo)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {datos.totales && (
                <tfoot className="sticky bottom-0 bg-secondary font-bold">
                  <tr className="border-t-2">
                    {datos.columnas.map((c) => (
                      <td key={c.clave} className={cn("px-4 py-3", c.tipo === "texto" ? "text-left" : "text-right tabular-nums")}>{formato(datos.totales![c.clave], c.tipo)}</td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        ) : null}
        {datos && datos.totalFilas > datos.filas.length && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/40 px-5 py-3 text-sm">
            <span className="text-muted-foreground">Mostrando {datos.filas.length.toLocaleString("es-CO")} de {datos.totalFilas.toLocaleString("es-CO")} filas. Los totales incluyen todas.</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setVerTodo(true)}>Mostrar todas</Button>
              <Button asChild size="sm"><a href={csv} download><FileSpreadsheet /> Bajar todas en CSV</a></Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
