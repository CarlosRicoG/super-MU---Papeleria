"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, FileUp, Package, PackageX, Pencil, Plus, Search, Tags, Wallet } from "lucide-react";
import { toast } from "sonner";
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
  DISPONIBLE: { texto: "Disponible", clase: "bg-mint/25 text-success hover:bg-mint/25" },
  BAJO: { texto: "Stock bajo", clase: "bg-accent/35 text-amber-900 hover:bg-accent/35" },
  AGOTADO: { texto: "Agotado", clase: "bg-coral/25 text-destructive hover:bg-coral/25" },
};

type Dialogo = "producto" | "importar" | "categorias" | null;

export function ProductosVista({
  categorias,
  resumen,
  puedeEditar,
}: {
  categorias: CategoriaFila[];
  resumen: Resumen;
  puedeEditar: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [tipo, setTipo] = useState("todos");
  const [estado, setEstado] = useState("activo");
  const [page, setPage] = useState(1);
  const [datos, setDatos] = useState<{ items: ProductoFila[]; total: number } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [editando, setEditando] = useState<ProductoFila | null>(null);

  useEffect(() => {
    const t = setTimeout(
      async () => {
        setCargando(true);
        const p = new URLSearchParams({ estado, page: String(page), pageSize: String(PAGE_SIZE) });
        if (q.trim()) p.set("q", q.trim());
        if (categoria !== "todas") p.set("categoryId", categoria);
        if (tipo !== "todos") p.set("tipo", tipo);
        try {
          const res = await fetch(`/api/products?${p}`);
          if (res.ok) setDatos(await res.json());
          else toast.error("No se pudo cargar el catálogo");
        } catch {
          toast.error("No hay conexión con el servidor");
        } finally {
          setCargando(false);
        }
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [q, categoria, tipo, estado, page, version]);

  const filtrar = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const recargar = () => {
    setVersion((v) => v + 1);
    router.refresh();
  };
  const abrirProducto = (p: ProductoFila | null) => {
    setEditando(p);
    setDialogo("producto");
  };

  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const tarjetas = [
    { titulo: "Productos activos", valor: String(resumen.total), Icon: Package, tono: "bg-secondary text-primary" },
    { titulo: "Agotados", valor: String(resumen.agotados), Icon: PackageX, tono: "bg-coral/20 text-destructive" },
    { titulo: "Stock bajo", valor: String(resumen.bajos), Icon: AlertTriangle, tono: "bg-accent/35 text-amber-900" },
    { titulo: "Valor del inventario", valor: formatCOP(resumen.valorInventario), Icon: Wallet, tono: "bg-mint/25 text-success" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Productos</h1>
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
        {tarjetas.map(({ titulo, valor, Icon, tono }) => (
          <Card key={titulo} className="rounded-2xl">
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
              <TableHead>Producto</TableHead>
              <TableHead className="hidden lg:table-cell">Categoría</TableHead>
              <TableHead className="hidden text-right md:table-cell">Compra</TableHead>
              <TableHead className="text-right">Venta</TableHead>
              <TableHead className="hidden text-right md:table-cell">Margen</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead>Estado</TableHead>
              {puedeEditar && <TableHead className="w-12" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((p) => {
              const e = ESTILO_ESTADO[p.estadoStock];
              return (
                <TableRow key={p.id} className={cn(!p.activo && "opacity-60")}>
                  <TableCell>
                    <p className="font-medium">{p.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      {[p.sku, p.marca, p.tipo === "INSUMO" ? "Insumo" : null].filter(Boolean).join(" · ") || "—"}
                    </p>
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
                      <Button variant="ghost" size="icon" onClick={() => abrirProducto(p)} aria-label={`Editar ${p.nombre}`}>
                        <Pencil />
                      </Button>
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
