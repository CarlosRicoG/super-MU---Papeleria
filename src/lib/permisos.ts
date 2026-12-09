// Super MU es un sistema administrativo: hoy existe un único rol, ADMIN.
// El mapa rol -> permisos se mantiene para poder añadir roles más adelante sin tocar el resto.
export const ROLES = ["ADMIN"] as const;
export type RolNombre = (typeof ROLES)[number];

export const PERMISOS = [
  "dashboard.ver",
  "ventas.crear",
  "ventas.ver_propias",
  "ventas.ver_todas",
  "ventas.anular",
  "clientes.gestionar",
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
};

export const ETIQUETA_ROL: Record<string, string> = {
  ADMIN: "Administrador",
};

export function permisosDe(rol: string): Permiso[] {
  return [...(POR_ROL[rol as RolNombre] ?? [])];
}

export function tienePermiso(rol: string, permiso: Permiso): boolean {
  return permisosDe(rol).includes(permiso);
}
