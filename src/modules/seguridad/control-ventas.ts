import { db } from "@/lib/db";

const UMBRAL_DESCUENTO = 20; // % del subtotal a partir del cual una venta se marca para revisar

export type ControlUsuario = {
  usuario: string; ventas: number; vendido: number; descuento: number; pctDescuento: number;
  anuladas: number; valorAnulado: number; devoluciones: number; reembolsado: number;
};

/** Para detectar abusos o errores repetidos: descuentos altos, anulaciones y devoluciones por persona en los últimos días. */
export async function controlDeVentas(dias = 30, ahora = new Date()) {
  const desde = new Date(ahora.getTime() - dias * 86_400_000);
  const [ventas, auditorias] = await Promise.all([
    db.sale.findMany({
      where: { fecha: { gte: desde } },
      select: { id: true, nro: true, fecha: true, subtotal: true, descuento: true, total: true, estado: true, user: { select: { nombre: true } } },
    }),
    db.auditLog.findMany({
      where: { accion: { in: ["VENTA_ANULADA", "DEVOLUCION_REGISTRADA"] }, fecha: { gte: desde } },
      select: { accion: true, detalle: true, user: { select: { nombre: true } } },
    }),
  ]);

  const porUsuario = new Map<string, ControlUsuario>();
  const fila = (nombre: string) =>
    porUsuario.get(nombre) ?? porUsuario.set(nombre, { usuario: nombre, ventas: 0, vendido: 0, descuento: 0, pctDescuento: 0, anuladas: 0, valorAnulado: 0, devoluciones: 0, reembolsado: 0 }).get(nombre)!;

  for (const v of ventas) {
    const f = fila(v.user.nombre);
    if (v.estado === "COMPLETADA") {
      f.ventas++;
      f.vendido += v.total;
      f.descuento += v.descuento;
    }
  }
  for (const a of auditorias) {
    const f = fila(a.user?.nombre ?? "Sistema");
    let d: { total?: number; reembolso?: number } = {};
    try { d = JSON.parse(a.detalle ?? "{}"); } catch { /* detalle ilegible: se cuenta sin valor */ }
    if (a.accion === "VENTA_ANULADA") { f.anuladas++; f.valorAnulado += d.total ?? 0; }
    else { f.devoluciones++; f.reembolsado += d.reembolso ?? 0; }
  }
  for (const f of porUsuario.values()) f.pctDescuento = f.vendido + f.descuento > 0 ? Math.round((f.descuento / (f.vendido + f.descuento)) * 1000) / 10 : 0;

  const sospechosas = ventas
    .filter((v) => v.estado === "COMPLETADA" && v.subtotal > 0 && (v.descuento / v.subtotal) * 100 >= UMBRAL_DESCUENTO)
    .map((v) => ({ id: v.id, nro: v.nro, fecha: v.fecha, usuario: v.user.nombre, subtotal: v.subtotal, descuento: v.descuento, pct: Math.round((v.descuento / v.subtotal) * 1000) / 10 }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 10);

  return { dias, umbral: UMBRAL_DESCUENTO, usuarios: [...porUsuario.values()].sort((a, b) => b.vendido - a.vendido), sospechosas };
}
export type ControlVentas = Awaited<ReturnType<typeof controlDeVentas>>;
