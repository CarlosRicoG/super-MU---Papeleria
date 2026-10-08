import type { EstadoStock } from "@/modules/productos/calculos";

export type CategoriaFila = { id: number; nombre: string; activo: boolean; productos: number };

export type ProductoFila = {
  id: number;
  nombre: string;
  sku: string | null;
  barcode: string | null;
  marca: string | null;
  tipo: "VENTA" | "INSUMO";
  unidad: string;
  precioCompra: number;
  precioVenta: number;
  stockActual: number;
  stockMinimo: number;
  activo: boolean;
  categoryId: number;
  supplierId: number | null;
  category: { id: number; nombre: string };
  gananciaUnidad: number;
  margenPct: number;
  valorInventario: number;
  estadoStock: EstadoStock;
};

export type Resumen = { total: number; agotados: number; bajos: number; valorInventario: number };
