import { tienePermiso, type Permiso } from "./permisos";

export type IconoMenu = "dashboard" | "ventas" | "inventario" | "compras" | "caja" | "reportes" | "admin";
export type ItemMenu = { label: string; href: string; permiso: Permiso };
export type SeccionMenu = { id: string; label: string; icono: IconoMenu; items: ItemMenu[] };

export const MENU: SeccionMenu[] = [
  { id: "dashboard", label: "Dashboard", icono: "dashboard", items: [{ label: "Dashboard", href: "/dashboard", permiso: "dashboard.ver" }] },
  {
    id: "ventas", label: "Ventas", icono: "ventas",
    items: [
      { label: "Nueva venta", href: "/ventas/nueva", permiso: "ventas.crear" },
      { label: "Historial", href: "/ventas", permiso: "ventas.ver_propias" },
      { label: "Cotizaciones", href: "/ventas/cotizaciones", permiso: "ventas.crear" },
      { label: "Clientes y fiados", href: "/ventas/clientes", permiso: "clientes.gestionar" },
      { label: "Cobranza", href: "/ventas/cobranza", permiso: "clientes.gestionar" },
    ],
  },
  {
    id: "inventario", label: "Inventario", icono: "inventario",
    items: [
      { label: "Productos", href: "/inventario/productos", permiso: "productos.ver" },
      { label: "Movimientos", href: "/inventario/movimientos", permiso: "inventario.gestionar" },
      { label: "Alertas", href: "/inventario/alertas", permiso: "inventario.gestionar" },
      { label: "Conteo físico", href: "/inventario/conteo", permiso: "inventario.gestionar" },
      { label: "Márgenes y precios", href: "/inventario/margenes", permiso: "productos.editar" },
      { label: "Kits y packs", href: "/inventario/kits", permiso: "productos.editar" },
      { label: "Promociones", href: "/inventario/promociones", permiso: "productos.editar" },
      { label: "Etiquetas", href: "/etiquetas", permiso: "productos.ver" },
    ],
  },
  {
    id: "compras", label: "Compras", icono: "compras",
    items: [
      { label: "Nueva compra", href: "/compras/nueva", permiso: "compras.gestionar" },
      { label: "Historial", href: "/compras", permiso: "compras.gestionar" },
      { label: "Agenda de pagos", href: "/compras/agenda", permiso: "compras.gestionar" },
      { label: "Proveedores", href: "/compras/proveedores", permiso: "proveedores.gestionar" },
    ],
  },
  {
    id: "caja", label: "Caja", icono: "caja",
    items: [
      { label: "Caja actual", href: "/caja", permiso: "caja.operar" },
      { label: "Gastos", href: "/caja/gastos", permiso: "gastos.gestionar" },
      { label: "Cierres", href: "/caja/cierres", permiso: "caja.operar" },
      { label: "Conciliación", href: "/caja/conciliacion", permiso: "caja.operar" },
    ],
  },
  { id: "reportes", label: "Reportes", icono: "reportes", items: [{ label: "Reportes", href: "/reportes", permiso: "reportes.ver" }] },
  {
    id: "admin", label: "Administración", icono: "admin",
    items: [
      { label: "Usuarios", href: "/admin/usuarios", permiso: "admin.usuarios" },
      { label: "Seguridad", href: "/admin/seguridad", permiso: "admin.usuarios" },
      { label: "Auditoría", href: "/admin/auditoria", permiso: "admin.auditoria" },
    ],
  },
];

export function menuPara(rol: string): SeccionMenu[] {
  return MENU.map((s) => ({ ...s, items: s.items.filter((i) => tienePermiso(rol, i.permiso)) })).filter(
    (s) => s.items.length > 0,
  );
}

export function rutaInicio(rol: string): string {
  return menuPara(rol)[0]?.items[0]?.href ?? "/login";
}

export function itemParaRuta(pathname: string): ItemMenu | undefined {
  return MENU.flatMap((s) => s.items)
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
