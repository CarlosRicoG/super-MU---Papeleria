export const ROLES = ["ADMIN", "VENDEDOR", "INVENTARIO"] as const;
export type RolNombre = (typeof ROLES)[number];

export const PERMISOS = [
  "dashboard.ver",
  "ventas.crear",
  "ventas.ver_propias",
  "ventas.ver_todas",
  "ventas.anular",
  "productos.ver",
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

const POR_ROL: Record<RolNombre, readonly Permiso[]> = {
  ADMIN: PERMISOS,
  VENDEDOR: ["ventas.crear", "ventas.ver_propias", "productos.ver", "caja.operar"],
  INVENTARIO: ["productos.ver", "productos.editar", "inventario.gestionar", "compras.gestionar", "proveedores.gestionar"],
};

export const ETIQUETA_ROL: Record<string, string> = {
  ADMIN: "Administrador",
  VENDEDOR: "Vendedor",
  INVENTARIO: "Inventario",
};

export function permisosDe(rol: string): Permiso[] {
  return [...(POR_ROL[rol as RolNombre] ?? [])];
}

export function tienePermiso(rol: string, permiso: Permiso): boolean {
  return permisosDe(rol).includes(permiso);
}
