import { db } from "@/lib/db";
import { resumenProductos } from "@/modules/productos/service";

const pad = (n: number) => String(n).padStart(2, "0");
const clave = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const DIA_MS = 24 * 60 * 60 * 1000;
const MAX_DIAS = 366;

/**
 * Cifras del dashboard a la fecha `ahora`. Solo cuentan ventas COMPLETADAS (las anuladas no suman).
 * Sin `rango` el período es el mes en curso (serie de 30 días, comparado con el mismo tramo del mes anterior);
 * con `rango` las cifras, la serie, el top y los métodos cubren ese rango (máx. 1 año, hasta `ahora`)
 * y se comparan con el tramo anterior de igual duración. "Hoy", inventario y deuda no dependen del período.
 */
export async function resumenDashboard(ahora: Date = new Date(), rango?: { desde: Date; hasta: Date }) {
  const y = ahora.getFullYear();
  const m = ahora.getMonth();
  const hoyIni = new Date(y, m, ahora.getDate());
  const mesIni = new Date(y, m, 1);
  const hace30 = new Date(y, m, ahora.getDate() - 29);
  const diasMesPrev = new Date(y, m, 0).getDate();

  let perIni = mesIni;
  let perFin = ahora;
  let serieIni = hace30;
  let diasSerie = 30;
  let prevIni = new Date(y, m - 1, 1);
  let prevFin = new Date(y, m - 1, Math.min(ahora.getDate(), diasMesPrev), ahora.getHours(), ahora.getMinutes(), ahora.getSeconds());
  if (rango) {
    perFin = rango.hasta > ahora ? ahora : rango.hasta;
    const minimoIni = new Date(perFin.getFullYear(), perFin.getMonth(), perFin.getDate() - (MAX_DIAS - 1));
    perIni = rango.desde < minimoIni ? minimoIni : rango.desde;
    serieIni = new Date(perIni.getFullYear(), perIni.getMonth(), perIni.getDate());
    const finDia = new Date(perFin.getFullYear(), perFin.getMonth(), perFin.getDate());
    diasSerie = Math.round((finDia.getTime() - serieIni.getTime()) / DIA_MS) + 1;
    const largo = perFin.getTime() - perIni.getTime();
    prevFin = new Date(perIni.getTime() - 1);
    prevIni = new Date(perIni.getTime() - largo - 1);
  }

  const completadas = (desde: Date, hasta: Date) => ({ estado: "COMPLETADA", fecha: { gte: desde, lte: hasta } });
  const agregarVentas = (desde: Date, hasta: Date) =>
    db.sale.aggregate({ where: completadas(desde, hasta), _sum: { total: true, ganancia: true }, _count: true });
  const minimo = db.product.fields.stockMinimo;
  const campos = { id: true, nombre: true, stockActual: true, stockMinimo: true, unidad: true } as const;

  const [hoy, mes, mesPrev, gastos, comprasAbiertas, inventario, ventas30, topItems, pagos, agotados, bajos] = await Promise.all([
    agregarVentas(hoyIni, ahora),
    agregarVentas(perIni, perFin),
    agregarVentas(prevIni, prevFin),
    db.cashEntry.aggregate({ where: { esGasto: true, fecha: { gte: perIni, lte: perFin } }, _sum: { valor: true } }),
    db.purchase.findMany({ where: { estado: "CONFIRMADA" }, select: { total: true, pagado: true } }),
    resumenProductos(),
    db.sale.findMany({ where: completadas(serieIni, perFin), select: { fecha: true, total: true } }),
    db.saleItem.groupBy({
      by: ["productId"],
      where: { sale: completadas(perIni, perFin) },
      _sum: { cantidad: true, subtotal: true },
      orderBy: { _sum: { subtotal: "desc" } },
      take: 5,
    }),
    db.salePayment.groupBy({ by: ["metodo"], where: { sale: completadas(perIni, perFin) }, _sum: { valor: true } }),
    db.product.findMany({ where: { activo: true, stockActual: { lte: 0 } }, select: campos, orderBy: { nombre: "asc" }, take: 5 }),
    db.product.findMany({ where: { activo: true, stockActual: { gt: 0, lte: minimo } }, select: campos, orderBy: [{ stockActual: "asc" }, { nombre: "asc" }], take: 5 }),
  ]);

  const totalMes = mes._sum.total ?? 0;
  const totalPrev = mesPrev._sum.total ?? 0;

  // serie diaria del período, 30 días por defecto (incluye los días sin ventas)
  const porDia = new Map<string, { total: number; ventas: number }>();
  for (let i = 0; i < diasSerie; i++) {
    porDia.set(clave(new Date(serieIni.getFullYear(), serieIni.getMonth(), serieIni.getDate() + i)), { total: 0, ventas: 0 });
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
    periodo: { desde: perIni, hasta: perFin },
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
