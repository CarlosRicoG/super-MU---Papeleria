import { db } from "@/lib/db";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import { resumenDashboard } from "@/modules/dashboard/service";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

/**
 * Informe ejecutivo de un período (máx. 1 año): reutiliza las cifras del dashboard y añade ventas por categoría,
 * gastos por categoría y los días de la semana y horas con más movimiento. Solo ventas COMPLETADAS.
 */
export async function informeEjecutivo(rango: { desde: string; hasta: string }, ahora: Date = new Date()) {
  const desde = inicioDelDia(rango.desde);
  const hasta = finDelDia(rango.hasta);
  const base = await resumenDashboard(ahora, { desde, hasta });
  const where = { estado: "COMPLETADA", fecha: { gte: base.periodo.desde, lte: base.periodo.hasta } };

  const [lineas, gastos, ventas, anuladas] = await Promise.all([
    db.saleItem.groupBy({ by: ["productId"], where: { sale: where }, _sum: { subtotal: true, cantidad: true } }),
    db.cashEntry.groupBy({ by: ["categoria"], where: { esGasto: true, fecha: { gte: base.periodo.desde, lte: base.periodo.hasta } }, _sum: { valor: true } }),
    db.sale.findMany({ where, select: { fecha: true, total: true } }),
    db.sale.count({ where: { estado: "ANULADA", fecha: { gte: base.periodo.desde, lte: base.periodo.hasta } } }),
  ]);

  const productos = await db.product.findMany({ where: { id: { in: lineas.map((l) => l.productId) } }, select: { id: true, category: { select: { nombre: true } } } });
  const categoriaDe = new Map(productos.map((p) => [p.id, p.category.nombre]));
  const porCategoria = new Map<string, { total: number; unidades: number }>();
  for (const l of lineas) {
    const nombre = categoriaDe.get(l.productId) ?? "Sin categoría";
    const c = porCategoria.get(nombre) ?? { total: 0, unidades: 0 };
    c.total += l._sum.subtotal ?? 0;
    c.unidades += l._sum.cantidad ?? 0;
    porCategoria.set(nombre, c);
  }

  const diasSemana = DIAS.map((dia) => ({ dia, ventas: 0, total: 0 }));
  const porHora = new Map<number, { ventas: number; total: number }>();
  for (const v of ventas) {
    const d = diasSemana[(v.fecha.getDay() + 6) % 7];
    d.ventas++;
    d.total += v.total;
    const h = porHora.get(v.fecha.getHours()) ?? { ventas: 0, total: 0 };
    h.ventas++;
    h.total += v.total;
    porHora.set(v.fecha.getHours(), h);
  }
  const horas = [...porHora.entries()].map(([hora, h]) => ({ hora, ...h })).sort((a, b) => a.hora - b.hora);
  const pico = horas.length ? [...horas].sort((a, b) => b.total - a.total)[0].hora : null;

  return {
    periodo: rango,
    resumen: {
      ventas: base.mes.ventas,
      total: base.mes.total,
      ganancia: base.mes.ganancia,
      ticketPromedio: base.mes.ticketPromedio,
      variacionPct: base.mes.variacionPct,
      gastos: base.gastosMes,
      utilidad: base.mes.ganancia - base.gastosMes,
      anuladas,
    },
    anterior: base.mesAnterior,
    categorias: [...porCategoria.entries()].map(([categoria, c]) => ({ categoria, ...c })).sort((a, b) => b.total - a.total),
    gastosPorCategoria: gastos.map((g) => ({ categoria: g.categoria ?? "Sin categoría", total: g._sum.valor ?? 0 })).sort((a, b) => b.total - a.total),
    diasSemana,
    horas,
    horaPico: pico,
    topProductos: base.topProductos,
    metodosPago: base.metodosPago,
    ventasPorDia: base.ventasPorDia,
    inventario: base.inventario,
    deudaProveedores: base.deudaProveedores,
  };
}

export type InformeEjecutivo = Awaited<ReturnType<typeof informeEjecutivo>>;
