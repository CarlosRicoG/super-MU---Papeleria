export type ProveedorFila = {
  id: number;
  nombre: string;
  empresa: string | null;
  nit: string | null;
  telefono: string | null;
  whatsapp: string | null;
  correo: string | null;
  direccion: string | null;
  contacto: string | null;
  notas: string | null;
  activo: boolean;
  productos: number;
  totalComprado: number;
  saldoPendiente: number;
  comprasPendientes: number;
};

export type ProveedorDetalle = Omit<ProveedorFila, "productos"> & {
  totalProductos: number;
  compras: { id: number; fecha: string; nroFactura: string | null; total: number; pagado: number; estadoPago: string; estado: string }[];
  productosSuministra: { id: number; nombre: string; stockActual: number; stockMinimo: number; unidad: string }[];
};

export type ResumenProveedores = { activos: number; saldoPendiente: number; proveedoresConSaldo: number };
