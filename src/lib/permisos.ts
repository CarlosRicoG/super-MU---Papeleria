// ADMIN lo puede todo. CAJERO atiende el mostrador: vende, cobra fiados, ve el catálogo y opera su caja,
// pero no anula ventas, no ve costos ni reportes y sus descuentos manuales tienen tope (LIMITE_DESCUENTO_CAJERO).
export const ROLES = ["ADMIN", "CAJERO"] as const;
export type RolNombre = (typeof ROLES)[number];

export const PERMISOS = [
  "dashboard.ver",
  "ventas.crear",
  "ventas.ver_propias",
  "ventas.ver_todas",
  "ventas.anular",
  "clientes.gestionar",
  "productos.ver",
  "productos.consultar",
  "productos.editar",
  "inventario.gestionar",
  "compras.gestionar",
  "proveedores.gestionar",
  "caja.operar",
  "gastos.gestionar",
  "reportes.ver",
  "admin.usuarios",
  "admin.auditoria",
] as const;
export type Permiso = (typeof PERMISOS)[number];

/** Descuento manual máximo (% del subtotal) que puede dar un cajero sin que lo autorice un administrador. */
export const LIMITE_DESCUENTO_CAJERO = 10;

const POR_ROL: Record<RolNombre, readonly Permiso[]> = {
  ADMIN: PERMISOS,
  CAJERO: ["ventas.crear", "ventas.ver_propias", "clientes.gestionar", "productos.consultar", "caja.operar"],
};

export const ETIQUETA_ROL: Record<string, string> = {
  ADMIN: "Administrador",
  CAJERO: "Cajero",
};

export function permisosDe(rol: string): Permiso[] {
  return [...(POR_ROL[rol as RolNombre] ?? [])];
}

export function tienePermiso(rol: string, permiso: Permiso): boolean {
  return permisosDe(rol).includes(permiso);
}
