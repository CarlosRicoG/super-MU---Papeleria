"use client";

import { useQDeUrl } from "@/lib/use-q-param";
import { llamarApi } from "@/lib/cliente";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, FileUp, History, Package, PackageX, Pencil, Plus, Search, Tags, Wallet } from "lucide-react";
import { toast } from "sonner";
import { AvatarProducto } from "@/components/comunes/AvatarProducto";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { EstadoStock } from "@/modules/productos/calculos";
import { CategoriasDialog } from "./CategoriasDialog";
import { ImportarDialog } from "./ImportarDialog";
import { ProductoDialog } from "./ProductoDialog";
import type { CategoriaFila, ProductoFila, Resumen } from "./tipos";

const PAGE_SIZE = 15;

const ESTILO_ESTADO: Record<EstadoStock, { texto: string; clase: string }> = {
  DISPONIBLE: { texto: "Disponible", clase: "tone-success" },
  BAJO: { texto: "Stock bajo", clase: "tone-warning" },
  AGOTADO: { texto: "Agotado", clase: "tone-danger" },
};

type Dialogo = "producto" | "importar" | "categorias" | null;
export type FiltrosIniciales = { stock?: string; orden?: string; dir?: string };

const STOCKS = ["DISPONIBLE", "BAJO", "AGOTADO"];
const ORDENES = ["nombre", "stock", "precio", "compra"];

export function ProductosVista({
  categorias,
  resumen,
  puedeEditar,
  inicial = {},
}: {
  categorias: CategoriaFila[];
  resumen: Resumen;
  puedeEditar: boolean;
  inicial?: FiltrosIniciales;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  useQDeUrl(setQ);
  const [categoria, setCategoria] = useState("todas");
  const [tipo, setTipo] = useState("todos");
  const [estado, setEstado] = useState("activo");
  const [stock, setStock] = useState(STOCKS.includes(inicial.stock ?? "") ? inicial.stock! : "todos");
  const [orden, setOrden] = useState(ORDENES.includes(inicial.orden ?? "") ? inicial.orden! : "nombre");
  const [dir, setDir] = useState(inicial.dir === "desc" ? "desc" : "asc");
  const [page, setPage] = useState(1);
  const [datos, setDatos] = useState<{ items: ProductoFila[]; total: number } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [editando, setEditando] = useState<ProductoFila | null>(null);

  useEffect(() => {
    let vigente = true;
    const t = setTimeout(
      async () => {
        setCargando(true);
        const p = new URLSearchParams({ estado, orden, dir, page: String(page), pageSize: String(PAGE_SIZE) });
        if (stock !== "todos") p.set("stock", stock);
        if (q.trim()) p.set("q", q.trim());
        if (categoria !== "todas") p.set("categoryId", categoria);
        if (tipo !== "todos") p.set("tipo", tipo);
        try {
          const res = await llamarApi(`/api/products?${p}`);
          const json = res.ok ? await res.json() : null;
          if (!vigente) return;
          if (json) setDatos(json);
          else toast.error("No se pudo cargar el catálogo");
        } catch {
          if (vigente) toast.error("No hay conexión con el servidor");
        } finally {
          if (vigente) setCargando(false);
        }
      },
      q ? 250 : 0,
    );
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [q, categoria, tipo, estado, stock, orden, dir, page, version]);

  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const recargar = () => {
    setVersion((v) => v + 1);
    router.refresh();
  };
  const ordenarPor = (columna: string) => {
    if (orden === columna) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setOrden(columna);
      setDir(columna === "nombre" ? "asc" : "desc");
    }
    setPage(1);
  };
  const abrirProducto = (p: ProductoFila | null) => {
    setEditando(p);
    setDialogo("producto");
  };

  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const tarjetas = [
    { titulo: "Productos activos", valor: String(resumen.total), Icon: Package, tono: "bg-secondary text-primary", accion: () => filtrar(() => { setStock("todos"); setEstado("activo"); }) },
    { titulo: "Agotados", valor: String(resumen.agotados), Icon: PackageX, tono: "tone-danger", accion: () => filtrar(() => { setStock("AGOTADO"); setEstado("activo"); }) },
    { titulo: "Stock bajo", valor: String(resumen.bajos), Icon: AlertTriangle, tono: "tone-warning", accion: () => filtrar(() => { setStock("BAJO"); setEstado("activo"); }) },
    { titulo: "Valor del inventario", valor: formatCOP(resumen.valorInventario), Icon: Wallet, tono: "tone-success", accion: undefined as undefined | (() => void) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Productos</h1>
          <p className="text-muted-foreground">Tu catálogo, con precios, márgenes y existencias.</p>
        </div>
        {puedeEditar && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDialogo("categorias")}>
              <Tags /> Categorías
            </Button>
            <Button variant="outline" onClick={() => setDialogo("importar")}>
              <FileUp /> Importar CSV
            </Button>
            <Button onClick={() => abrirProducto(null)}>
              <Plus /> Nuevo producto
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tarjetas.map(({ titulo, valor, Icon, tono, accion }) => (
          <Card
            key={titulo}
            onClick={accion}
            className={cn("rounded-2xl transition-shadow", accion && "cursor-pointer hover:shadow-md hover:ring-2 hover:ring-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary")}
            role={accion ? "button" : undefined}
            tabIndex={accion ? 0 : undefined}
            onKeyDown={accion ? (e) => (e.key === "Enter" || e.key === " ") && accion() : undefined}
          >
            <CardContent className="flex items-center gap-4 p-5">
              <div className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tono)}>
                <Icon className="size-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{titulo}</p>
                <p className="truncate font-display text-2xl font-bold">{valor}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => filtrar(() => setQ(e.target.value))}
            placeholder="Buscar por nombre, SKU, código de barras o marca…"
            className="h-10 bg-card pl-9"
          />
        </div>
        <Select value={categoria} onValueChange={(v) => filtrar(() => setCategoria(v))}>
          <SelectTrigger className="w-48 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas las categorías</SelectItem>
            {categorias.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tipo} onValueChange={(v) => filtrar(() => setTipo(v))}>
          <SelectTrigger className="w-36 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los tipos</SelectItem>
            <SelectItem value="VENTA">Venta</SelectItem>
            <SelectItem value="INSUMO">Insumo</SelectItem>
          </SelectContent>
        </Select>
        <Select value={stock} onValueChange={(v) => filtrar(() => setStock(v))}>
          <SelectTrigger className="w-40 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todo el stock</SelectItem>
            <SelectItem value="DISPONIBLE">Disponibles</SelectItem>
            <SelectItem value="BAJO">Stock bajo</SelectItem>
            <SelectItem value="AGOTADO">Agotados</SelectItem>
          </SelectContent>
        </Select>
        <Select value={estado} onValueChange={(v) => filtrar(() => setEstado(v))}>
          <SelectTrigger className="w-36 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="activo">Activos</SelectItem>
            <SelectItem value="inactivo">Inactivos</SelectItem>
            <SelectItem value="todos">Todos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm transition-opacity", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className=""><CabeceraOrden etiqueta="Producto" columna="nombre" orden={orden} dir={dir} onClick={ordenarPor} /></TableHead>
              <TableHead className="hidden lg:table-cell">Categoría</TableHead>
              <TableHead className="hidden text-right md:table-cell"><CabeceraOrden etiqueta="Compra" columna="compra" orden={orden} dir={dir} onClick={ordenarPor} /></TableHead>
              <TableHead className="text-right"><CabeceraOrden etiqueta="Venta" columna="precio" orden={orden} dir={dir} onClick={ordenarPor} /></TableHead>
              <TableHead className="hidden text-right md:table-cell">Margen</TableHead>
              <TableHead className="text-right"><CabeceraOrden etiqueta="Stock" columna="stock" orden={orden} dir={dir} onClick={ordenarPor} /></TableHead>
              <TableHead>Estado</TableHead>
              {puedeEditar && <TableHead className="w-24" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((p) => {
              const e = ESTILO_ESTADO[p.estadoStock];
              return (
                <TableRow key={p.id} className={cn(!p.activo && "opacity-60")}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <AvatarProducto nombre={p.nombre} className="size-10" />
                      <div className="min-w-0">
                        <p className="font-medium">{p.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {[p.sku, p.marca, p.tipo === "INSUMO" ? "Insumo" : null].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{p.category.nombre}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground md:table-cell">{formatCOP(p.precioCompra)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCOP(p.precioVenta)}</TableCell>
                  <TableCell className="hidden text-right md:table-cell">
                    <span className={cn("font-medium", p.margenPct < 0 ? "text-destructive" : "text-success")}>{p.margenPct}%</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-semibold">{p.stockActual}</span>
                    <span className="ml-1 text-xs text-muted-foreground">{p.unidad}</span>
                  </TableCell>
                  <TableCell>
                    {p.activo ? <Badge className={e.clase}>{e.texto}</Badge> : <Badge variant="secondary">Inactivo</Badge>}
                  </TableCell>
                  {puedeEditar && (
                    <TableCell>
                      <div className="flex justify-end gap-0.5">
                        <Button asChild variant="ghost" size="icon" aria-label={`Ver movimientos de ${p.nombre}`}>
                          <Link href={`/inventario/movimientos?productId=${p.id}`}><History /></Link>
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => abrirProducto(p)} aria-label={`Editar ${p.nombre}`}>
                          <Pencil />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {datos && total === 0 && (
          <div className="grid place-items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
              <Package className="size-7" />
            </div>
            <p className="font-display text-lg font-bold">No hay productos para mostrar</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {q || categoria !== "todas" || tipo !== "todos" || estado !== "activo"
                ? "Prueba cambiando la búsqueda o los filtros."
                : puedeEditar
                  ? "Crea el primero o carga todo tu catálogo de una vez con Importar CSV."
                  : "Todavía no se ha cargado el catálogo."}
            </p>
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {total} {total === 1 ? "producto" : "productos"}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Página anterior">
              <ChevronLeft />
            </Button>
            <span>
              Página {page} de {paginas}
            </span>
            <Button variant="outline" size="icon" disabled={page >= paginas} onClick={() => setPage(page + 1)} aria-label="Página siguiente">
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}

      {dialogo === "producto" && (
        <ProductoDialog
          key={editando?.id ?? "nuevo"}
          producto={editando}
          categorias={categorias.filter((c) => c.activo || c.id === editando?.categoryId)}
          onCerrar={() => setDialogo(null)}
          onGuardado={recargar}
        />
      )}
      {dialogo === "importar" && <ImportarDialog onCerrar={() => setDialogo(null)} onImportado={recargar} />}
      {dialogo === "categorias" && <CategoriasDialog categorias={categorias} onCerrar={() => setDialogo(null)} onCambio={recargar} />}
    </div>
  );
}

function CabeceraOrden({ etiqueta, columna, orden, dir, onClick }: { etiqueta: string; columna: string; orden: string; dir: string; onClick: (c: string) => void }) {
  const activa = orden === columna;
  const Icono = !activa ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button type="button" onClick={() => onClick(columna)} className={cn("inline-flex items-center gap-1 font-medium hover:text-foreground", activa && "text-foreground")}>
      {etiqueta}
      <Icono className={cn("size-3.5", !activa && "opacity-40")} />
    </button>
  );
}
