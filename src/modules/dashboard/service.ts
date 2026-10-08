import { db } from "@/lib/db";
import { resumenProductos } from "@/modules/productos/service";

const pad = (n: number) => String(n).padStart(2, "0");
const clave = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Cifras del dashboard a la fecha `ahora`. Solo cuentan ventas COMPLETADAS (las anuladas no suman). */
export async function resumenDashboard(ahora: Date = new Date()) {
  const y = ahora.getFullYear();
  const m = ahora.getMonth();
  const hoyIni = new Date(y, m, ahora.getDate());
  const mesIni = new Date(y, m, 1);
  const hace30 = new Date(y, m, ahora.getDate() - 29);
  const prevIni = new Date(y, m - 1, 1);
  const diasMesPrev = new Date(y, m, 0).getDate();
  const prevFin = new Date(y, m - 1, Math.min(ahora.getDate(), diasMesPrev), ahora.getHours(), ahora.getMinutes(), ahora.getSeconds());

  const completadas = (desde: Date, hasta: Date) => ({ estado: "COMPLETADA", fecha: { gte: desde, lte: hasta } });
  const agregarVentas = (desde: Date, hasta: Date) =>
    db.sale.aggregate({ where: completadas(desde, hasta), _sum: { total: true, ganancia: true }, _count: true });
  const minimo = db.product.fields.stockMinimo;
  const campos = { id: true, nombre: true, stockActual: true, stockMinimo: true, unidad: true } as const;

  const [hoy, mes, mesPrev, gastos, comprasAbiertas, inventario, ventas30, topItems, pagos, agotados, bajos] = await Promise.all([
    agregarVentas(hoyIni, ahora),
    agregarVentas(mesIni, ahora),
    agregarVentas(prevIni, prevFin),
    db.cashEntry.aggregate({ where: { esGasto: true, fecha: { gte: mesIni, lte: ahora } }, _sum: { valor: true } }),
    db.purchase.findMany({ where: { estado: "CONFIRMADA" }, select: { total: true, pagado: true } }),
    resumenProductos(),
    db.sale.findMany({ where: completadas(hace30, ahora), select: { fecha: true, total: true } }),
    db.saleItem.groupBy({
      by: ["productId"],
      where: { sale: completadas(mesIni, ahora) },
      _sum: { cantidad: true, subtotal: true },
      orderBy: { _sum: { subtotal: "desc" } },
      take: 5,
    }),
    db.salePayment.groupBy({ by: ["metodo"], where: { sale: completadas(mesIni, ahora) }, _sum: { valor: true } }),
    db.product.findMany({ where: { activo: true, stockActual: { lte: 0 } }, select: campos, orderBy: { nombre: "asc" }, take: 5 }),
    db.product.findMany({ where: { activo: true, stockActual: { gt: 0, lte: minimo } }, select: campos, orderBy: [{ stockActual: "asc" }, { nombre: "asc" }], take: 5 }),
  ]);

  const totalMes = mes._sum.total ?? 0;
  const totalPrev = mesPrev._sum.total ?? 0;

  // serie diaria de los últimos 30 días (incluye los días sin ventas)
  const porDia = new Map<string, { total: number; ventas: number }>();
  for (let i = 0; i < 30; i++) {
    porDia.set(clave(new Date(hace30.getFullYear(), hace30.getMonth(), hace30.getDate() + i)), { total: 0, ventas: 0 });
  }
  for (const v of ventas30) {
    const d = porDia.get(clave(v.fecha));
    if (d) {
      d.total += v.total;
      d.ventas++;
    }
  }

  const nombres = new Map(
    (await db.product.findMany({ where: { id: { in: topItems.map((t) => t.productId) } }, select: { id: true, nombre: true } })).map((p) => [p.id, p.nombre]),
  );

  return {
    hoy: { ventas: hoy._count, total: hoy._sum.total ?? 0, ganancia: hoy._sum.ganancia ?? 0 },
    mes: {
      ventas: mes._count,
      total: totalMes,
      ganancia: mes._sum.ganancia ?? 0,
      ticketPromedio: mes._count > 0 ? Math.round(totalMes / mes._count) : 0,
      variacionPct: totalPrev > 0 ? Math.round(((totalMes - totalPrev) / totalPrev) * 1000) / 10 : null,
    },
    mesAnterior: { total: totalPrev, ventas: mesPrev._count },
    gastosMes: gastos._sum.valor ?? 0,
    deudaProveedores: {
      total: comprasAbiertas.reduce((s, c) => s + (c.total - c.pagado), 0),
      compras: comprasAbiertas.filter((c) => c.total > c.pagado).length,
    },
    inventario,
    ventasPorDia: [...porDia.entries()].map(([fecha, d]) => ({ fecha, ...d })),
    topProductos: topItems.map((t) => ({
      productId: t.productId,
      nombre: nombres.get(t.productId) ?? "Producto",
      unidades: t._sum.cantidad ?? 0,
      ingresos: t._sum.subtotal ?? 0,
    })),
    metodosPago: pagos
      .map((p) => ({ metodo: p.metodo, total: p._sum.valor ?? 0 }))
      .sort((a, b) => b.total - a.total),
    alertas: { agotados, bajos },
  };
}

export type ResumenDashboard = Awaited<ReturnType<typeof resumenDashboard>>;
