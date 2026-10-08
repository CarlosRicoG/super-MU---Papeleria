"use client";

import { llamarApi } from "@/lib/cliente";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatCOP } from "@/lib/money";
import { calcularProducto } from "@/modules/productos/calculos";
import type { CategoriaFila, ProductoFila } from "./tipos";

type Form = {
  nombre: string; categoryId: string; sku: string; barcode: string; marca: string; tipo: string; unidad: string;
  precioCompra: string; precioVenta: string; stockMinimo: string; stockInicial: string; activo: boolean; supplierId: string;
};

const desdeProducto = (p: ProductoFila | null): Form => ({
  nombre: p?.nombre ?? "",
  categoryId: p ? String(p.categoryId) : "",
  sku: p?.sku ?? "",
  barcode: p?.barcode ?? "",
  marca: p?.marca ?? "",
  tipo: p?.tipo ?? "VENTA",
  unidad: p?.unidad ?? "und",
  precioCompra: p ? String(p.precioCompra) : "",
  precioVenta: p ? String(p.precioVenta) : "",
  stockMinimo: p ? String(p.stockMinimo) : "",
  stockInicial: "",
  activo: p?.activo ?? true,
  supplierId: p?.supplierId ? String(p.supplierId) : "none",
});

const num = (v: string) => (v.trim() === "" ? 0 : Number(v));

export function ProductoDialog({
  producto, categorias, onCerrar, onGuardado,
}: {
  producto: ProductoFila | null;
  categorias: CategoriaFila[];
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [f, setF] = useState<Form>(() => desdeProducto(producto));
  const [guardando, setGuardando] = useState(false);
  const [proveedores, setProveedores] = useState<{ id: number; nombre: string; activo: boolean }[]>([]);
  useEffect(() => {
    llamarApi("/api/suppliers?estado=todos&pageSize=100")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setProveedores(d.items))
      .catch(() => {});
  }, []);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const calc = calcularProducto({ precioCompra: num(f.precioCompra), precioVenta: num(f.precioVenta), stockActual: 0, stockMinimo: 0 });

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const body = {
        nombre: f.nombre, categoryId: Number(f.categoryId), sku: f.sku, barcode: f.barcode, marca: f.marca,
        tipo: f.tipo, unidad: f.unidad, precioCompra: num(f.precioCompra), precioVenta: num(f.precioVenta),
        stockMinimo: num(f.stockMinimo),
        supplierId: f.supplierId === "none" ? null : Number(f.supplierId),
        ...(producto ? { activo: f.activo } : { stockInicial: num(f.stockInicial) }),
      };
      const res = await llamarApi(producto ? `/api/products/${producto.id}` : "/api/products", {
        method: producto ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo guardar el producto");
        return;
      }
      toast.success(producto ? "Producto actualizado" : "Producto creado");
      onGuardado();
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{producto ? "Editar producto" : "Nuevo producto"}</DialogTitle>
            <DialogDescription>
              {producto
                ? "El stock no se edita aquí: cambia con compras, ventas y ajustes de inventario."
                : "Si pones un stock inicial, queda registrado como el primer movimiento de inventario."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="p-nombre">Nombre</Label>
              <Input id="p-nombre" required value={f.nombre} onChange={(e) => set("nombre", e.target.value)} autoFocus />
            </div>
            <div className="space-y-2">
              <Label>Categoría</Label>
              <Select value={f.categoryId} onValueChange={(v) => set("categoryId", v)}>
                <SelectTrigger><SelectValue placeholder="Elige una categoría" /></SelectTrigger>
                <SelectContent>
                  {categorias.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-marca">Marca</Label>
              <Input id="p-marca" value={f.marca} onChange={(e) => set("marca", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-sku">SKU</Label>
              <Input id="p-sku" value={f.sku} onChange={(e) => set("sku", e.target.value)} placeholder="Opcional" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-barcode">Código de barras</Label>
              <Input id="p-barcode" inputMode="numeric" value={f.barcode} onChange={(e) => set("barcode", e.target.value)} placeholder="Opcional (o escanéalo)" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-compra">Precio de compra</Label>
              <Input id="p-compra" type="number" min={0} step={1} value={f.precioCompra} onChange={(e) => set("precioCompra", e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-venta">Precio de venta</Label>
              <Input id="p-venta" type="number" min={0} step={1} value={f.precioVenta} onChange={(e) => set("precioVenta", e.target.value)} placeholder="0" />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-secondary px-4 py-3 text-sm sm:col-span-2">
              <span className="text-secondary-foreground">
                Ganancia por unidad: <b>{formatCOP(calc.gananciaUnidad)}</b>
              </span>
              <span className={calc.margenPct < 0 ? "font-bold text-destructive" : "font-bold text-success"}>
                Margen {calc.margenPct}%
              </span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="p-min">Stock mínimo</Label>
              <Input id="p-min" type="number" min={0} step={1} value={f.stockMinimo} onChange={(e) => set("stockMinimo", e.target.value)} placeholder="0" />
            </div>
            {!producto && (
              <div className="space-y-2">
                <Label htmlFor="p-stock">Stock inicial</Label>
                <Input id="p-stock" type="number" min={0} step={1} value={f.stockInicial} onChange={(e) => set("stockInicial", e.target.value)} placeholder="0" />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="p-unidad">Unidad</Label>
              <Input id="p-unidad" required value={f.unidad} onChange={(e) => set("unidad", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={f.tipo} onValueChange={(v) => set("tipo", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="VENTA">Venta (aparece en el POS)</SelectItem>
                  <SelectItem value="INSUMO">Insumo (uso interno)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Proveedor principal</Label>
              <Select value={f.supplierId} onValueChange={(v) => set("supplierId", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin proveedor</SelectItem>
                  {proveedores.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>{s.nombre}{s.activo ? "" : " (inactivo)"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Con proveedor, las alertas de reposición agrupan tus pedidos por proveedor.</p>
            </div>
            {producto && (
              <div className="flex items-center justify-between rounded-xl border p-3 sm:col-span-2">
                <div>
                  <Label htmlFor="p-activo">Producto activo</Label>
                  <p className="text-xs text-muted-foreground">Desactívalo en vez de borrarlo: conserva su historial.</p>
                </div>
                <Switch id="p-activo" checked={f.activo} onCheckedChange={(v) => set("activo", v)} />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando || !f.categoryId}>{guardando ? "Guardando…" : "Guardar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
