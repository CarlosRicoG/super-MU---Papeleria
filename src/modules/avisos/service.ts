import { db } from "@/lib/db";
import { formatCOP } from "@/lib/money";
import { agendaPagos } from "@/modules/compras/agenda";
import { resumenClientes } from "@/modules/clientes/service";

export type Aviso = { id: string; nivel: "alta" | "media" | "info"; titulo: string; detalle: string; href: string };

const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-CO")} ${n === 1 ? uno : varios}`;

/** Lo que requiere atención ahora: stock, pagos a proveedores y estado de la caja. `pendientes` no cuenta los avisos informativos. */
export async function avisos(ahora: Date = new Date()) {
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const [agotados, bajos, agenda, caja, porCobrar, fallosLogin, bajoCosto] = await Promise.all([
    db.product.count({ where: { activo: true, stockActual: { lte: 0 } } }),
    db.product.count({ where: { activo: true, stockActual: { gt: 0, lte: db.product.fields.stockMinimo } } }),
    agendaPagos(ahora),
    db.cashSession.findFirst({ where: { estado: "ABIERTA" }, orderBy: { abiertaEn: "desc" }, select: { abiertaEn: true } }),
    resumenClientes(),
    db.auditLog.count({ where: { accion: "LOGIN_FALLIDO", fecha: { gte: new Date(ahora.getTime() - 3_600_000) } } }),
    db.product.count({ where: { activo: true, esKit: false, precioCompra: { gt: 0 }, precioVenta: { lte: db.product.fields.precioCompra } } }),
  ]);

  const items: Aviso[] = [];
  const vencidas = agenda.items.filter((i) => i.grupo === "VENCIDA");
  const hoy = agenda.items.filter((i) => i.grupo === "HOY");
  if (vencidas.length > 0) {
    items.push({ id: "vencidas", nivel: "alta", titulo: `${plural(vencidas.length, "pago vencido", "pagos vencidos")} a proveedores`, detalle: `Suman ${formatCOP(agenda.totales.VENCIDA)}`, href: "/compras/agenda" });
  }
  if (hoy.length > 0) {
    items.push({ id: "hoy", nivel: "media", titulo: `${plural(hoy.length, "pago vence", "pagos vencen")} hoy`, detalle: `Suman ${formatCOP(agenda.totales.HOY)}`, href: "/compras/agenda" });
  }
  if (agotados > 0) {
    items.push({ id: "agotados", nivel: "alta", titulo: `${plural(agotados, "producto agotado", "productos agotados")}`, detalle: "No puedes venderlos hasta reponerlos", href: "/inventario/productos?stock=AGOTADO" });
  }
  if (bajos > 0) {
    items.push({ id: "bajos", nivel: "media", titulo: `${plural(bajos, "producto con stock bajo", "productos con stock bajo")}`, detalle: "Están por debajo de su mínimo", href: "/inventario/alertas" });
  }
  if (bajoCosto > 0) {
    items.push({ id: "bajo-costo", nivel: "media", titulo: `${plural(bajoCosto, "producto se vende", "productos se venden")} por debajo del costo`, detalle: "Estás perdiendo plata en cada venta: revisa Márgenes y precios", href: "/inventario/margenes" });
  }
  if (fallosLogin >= 10) {
    items.push({ id: "seguridad", nivel: "alta", titulo: `${plural(fallosLogin, "intento de ingreso fallido", "intentos de ingreso fallidos")} en la última hora`, detalle: "Alguien puede estar probando contraseñas: revisa Seguridad", href: "/admin/seguridad" });
  }
  if (porCobrar.deudores > 0) {
    items.push({ id: "fiados", nivel: "info", titulo: `Te deben ${formatCOP(porCobrar.porCobrar)}`, detalle: `${plural(porCobrar.deudores, "cliente con saldo", "clientes con saldo")} por fiados`, href: "/ventas/clientes" });
  }
  if (!caja) {
    items.push({ id: "caja", nivel: "info", titulo: "La caja está cerrada", detalle: "Ábrela para poder registrar ventas", href: "/caja" });
  } else if (caja.abiertaEn < inicioHoy) {
    items.push({ id: "caja", nivel: "media", titulo: "Caja abierta desde un día anterior", detalle: "Cierra el turno para que el efectivo cuadre", href: "/caja" });
  }
  return { items, pendientes: items.filter((i) => i.nivel !== "info").length };
}

export type Avisos = Awaited<ReturnType<typeof avisos>>;
