import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import { listarGastos } from "@/modules/caja/service";
import { ETIQUETA_MOTIVO } from "@/modules/inventario/schema";
import { calcularProducto } from "@/modules/productos/calculos";
import type { Columna, Fila, Reporte } from "./csv";
import { AGRUPACIONES, type ParametrosReporte, type TipoReporte } from "./schema";

const DIAS_MAXIMOS = 800;
const pad = (n: number) => String(n).padStart(2, "0");
const diaDe = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mesDe = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const suma = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const pct = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0);

const col = (clave: string, etiqueta: string, tipo: Columna["tipo"] = "texto"): Columna => ({ clave, etiqueta, tipo });

/** Agrupa filas por clave y devuelve las entradas en orden de aparición. */
function agrupar<T>(xs: T[], clave: (x: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const k = clave(x);
    (m.get(k) ?? m.set(k, []).get(k)!).push(x);
  }
  return m;
}

function resolverPeriodo(p: ParametrosReporte, ahora = new Date()) {
  const desde = p.desde ?? `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-01`;
  const hasta = p.hasta ?? diaDe(ahora);
  const ini = inicioDelDia(desde);
  const fin = finDelDia(hasta);
  if (ini > fin) throw new ApiError(400, "La fecha inicial no puede ser posterior a la final");
  if ((fin.getTime() - ini.getTime()) / 86_400_000 > DIAS_MAXIMOS) throw new ApiError(400, `El rango máximo es de ${DIAS_MAXIMOS} días`);
  return { desde, hasta, ini, fin };
}

export async function generarReporte(tipo: TipoReporte, p: ParametrosReporte): Promise<Reporte> {
  const per = resolverPeriodo(p);
  const opciones = AGRUPACIONES[tipo];
  const dias = (per.fin.getTime() - per.ini.getTime()) / 86_400_000;
  const porDefecto = tipo === "rentabilidad" ? (dias <= 45 ? "dia" : "mes") : opciones[0];
  const agrupacion = p.agrupar ?? porDefecto;
  if (!opciones.includes(agrupacion)) throw new ApiError(400, `Agrupación inválida. Opciones: ${opciones.join(", ")}`);

  const base = { agrupar: agrupacion, periodo: { desde: per.desde, hasta: per.hasta } };
  const r = await {
    ventas: () => reporteVentas(agrupacion, per),
    inventario: () => reporteInventario(agrupacion, per, p),
    compras: () => reporteCompras(agrupacion, per),
    rentabilidad: () => reporteRentabilidad(agrupacion, per),
    gastos: () => reporteGastos(agrupacion, per),
  }[tipo]();
  return { ...base, ...r, totalFilas: r.filas.length };
}

type Periodo = ReturnType<typeof resolverPeriodo>;
type Parcial = Pick<Reporte, "titulo" | "columnas" | "filas" | "totales">;

// ---------- ventas ----------
async function reporteVentas(por: string, per: Periodo): Promise<Parcial> {
  const rango = { gte: per.ini, lte: per.fin };
  const completada = { estado: "COMPLETADA", fecha: rango };

  if (por === "producto" || por === "categoria") {
    const items = await db.saleItem.findMany({
      where: { sale: completada },
      select: { productId: true, cantidad: true, subtotal: true, costoUnitario: true, product: { select: { nombre: true, sku: true, category: { select: { nombre: true } } } } },
    });
    const grupos = agrupar(items, (i) => (por === "producto" ? String(i.productId) : i.product.category.nombre));
    const filas: Fila[] = [...grupos.entries()].map(([k, xs]) => {
      const ingresos = suma(xs.map((i) => i.subtotal));
      const costo = suma(xs.map((i) => i.costoUnitario * i.cantidad));
      const comun = { unidades: suma(xs.map((i) => i.cantidad)), ingresos, costo, ganancia: ingresos - costo, margen: pct(ingresos - costo, ingresos) };
      return por === "producto" ? { producto: xs[0].product.nombre, sku: xs[0].product.sku, ...comun } : { categoria: k, ...comun };
    });
    filas.sort((a, b) => (b.ingresos as number) - (a.ingresos as number));
    const ingresos = suma(filas.map((f) => f.ingresos as number));
    const costo = suma(filas.map((f) => f.costo as number));
    const etiqueta = por === "producto" ? col("producto", "Producto") : col("categoria", "Categoría");
    return {
      titulo: `Ventas por ${por === "producto" ? "producto" : "categoría"}`,
      columnas: [etiqueta, ...(por === "producto" ? [col("sku", "SKU")] : []), col("unidades", "Unidades", "numero"), col("ingresos", "Ingresos", "moneda"), col("costo", "Costo", "moneda"), col("ganancia", "Ganancia bruta", "moneda"), col("margen", "Margen %", "porcentaje")],
      filas,
      totales: { [por]: "TOTAL", unidades: suma(filas.map((f) => f.unidades as number)), ingresos, costo, ganancia: ingresos - costo, margen: pct(ingresos - costo, ingresos) },
    };
  }

  if (por === "metodo") {
    const pagos = await db.salePayment.findMany({ where: { sale: completada }, select: { metodo: true, valor: true } });
    const filas: Fila[] = [...agrupar(pagos, (x) => x.metodo).entries()]
      .map(([m, xs]) => ({ metodo: ETIQUETA_METODO[m] ?? m, pagos: xs.length, total: suma(xs.map((x) => x.valor)) }))
      .sort((a, b) => b.total - a.total);
    const total = suma(filas.map((f) => f.total as number));
    return {
      titulo: "Ventas por método de pago",
      columnas: [col("metodo", "Método"), col("pagos", "Pagos", "numero"), col("total", "Total", "moneda"), col("participacion", "% del total", "porcentaje")],
      filas: filas.map((f) => ({ ...f, participacion: pct(f.total as number, total) })),
      totales: { metodo: "TOTAL", pagos: suma(filas.map((f) => f.pagos as number)), total, participacion: total > 0 ? 100 : 0 },
    };
  }

  const ventas = await db.sale.findMany({
    where: completada,
    select: { fecha: true, subtotal: true, descuento: true, total: true, ganancia: true, user: { select: { nombre: true } }, items: { select: { cantidad: true } } },
  });

  if (por === "usuario") {
    const filas: Fila[] = [...agrupar(ventas, (v) => v.user.nombre).entries()]
      .map(([u, xs]) => {
        const total = suma(xs.map((v) => v.total));
        return { usuario: u, ventas: xs.length, total, ganancia: suma(xs.map((v) => v.ganancia)), ticket: Math.round(total / xs.length) };
      })
      .sort((a, b) => b.total - a.total);
    const total = suma(ventas.map((v) => v.total));
    return {
      titulo: "Ventas por usuario",
      columnas: [col("usuario", "Usuario"), col("ventas", "Ventas", "numero"), col("total", "Total", "moneda"), col("ganancia", "Ganancia", "moneda"), col("ticket", "Ticket promedio", "moneda")],
      filas,
      totales: { usuario: "TOTAL", ventas: ventas.length, total, ganancia: suma(ventas.map((v) => v.ganancia)), ticket: ventas.length ? Math.round(total / ventas.length) : 0 },
    };
  }

  const filas: Fila[] = [...agrupar(ventas, (v) => diaDe(v.fecha)).entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fecha, xs]) => {
      const total = suma(xs.map((v) => v.total));
      const ganancia = suma(xs.map((v) => v.ganancia));
      return { fecha, ventas: xs.length, unidades: suma(xs.flatMap((v) => v.items.map((i) => i.cantidad))), descuento: suma(xs.map((v) => v.descuento)), total, ganancia, margen: pct(ganancia, total) };
    });
  const total = suma(ventas.map((v) => v.total));
  const ganancia = suma(ventas.map((v) => v.ganancia));
  return {
    titulo: "Ventas por día",
    columnas: [col("fecha", "Fecha"), col("ventas", "Ventas", "numero"), col("unidades", "Unidades", "numero"), col("descuento", "Descuentos", "moneda"), col("total", "Total", "moneda"), col("ganancia", "Ganancia", "moneda"), col("margen", "Margen %", "porcentaje")],
    filas,
    totales: { fecha: "TOTAL", ventas: ventas.length, unidades: suma(filas.map((f) => f.unidades as number)), descuento: suma(ventas.map((v) => v.descuento)), total, ganancia, margen: pct(ganancia, total) },
  };
}

// ---------- inventario ----------
async function reporteInventario(por: string, per: Periodo, p: ParametrosReporte): Promise<Parcial> {
  if (por === "movimientos") {
    const movs = await db.inventoryMovement.groupBy({ by: ["motivo", "tipo"], where: { fecha: { gte: per.ini, lte: per.fin } }, _sum: { cantidad: true }, _count: true });
    const filas: Fila[] = [...agrupar(movs, (m) => m.motivo).entries()]
      .map(([motivo, xs]) => ({
        motivo: ETIQUETA_MOTIVO[motivo] ?? motivo,
        movimientos: suma(xs.map((x) => x._count)),
        entradas: suma(xs.filter((x) => x.tipo === "ENTRADA").map((x) => x._sum.cantidad ?? 0)),
        salidas: suma(xs.filter((x) => x.tipo === "SALIDA").map((x) => x._sum.cantidad ?? 0)),
      }))
      .sort((a, b) => (b.movimientos as number) - (a.movimientos as number));
    return {
      titulo: "Movimientos de inventario por motivo",
      columnas: [col("motivo", "Motivo"), col("movimientos", "Movimientos", "numero"), col("entradas", "Unidades que entran", "numero"), col("salidas", "Unidades que salen", "numero")],
      filas,
      totales: { motivo: "TOTAL", movimientos: suma(filas.map((f) => f.movimientos as number)), entradas: suma(filas.map((f) => f.entradas as number)), salidas: suma(filas.map((f) => f.salidas as number)) },
    };
  }

  if (por === "rotacion") {
    const [productos, vendidos] = await Promise.all([
      db.product.findMany({ where: { activo: true, esKit: false, stockActual: { gt: 0 }, ...(p.categoryId ? { categoryId: p.categoryId } : {}) }, include: { category: { select: { nombre: true } } } }),
      db.saleItem.groupBy({ by: ["productId"], where: { sale: { estado: "COMPLETADA", fecha: { gte: per.ini, lte: per.fin } } }, _sum: { cantidad: true } }),
    ]);
    const vendidoDe = new Map(vendidos.map((v) => [v.productId, v._sum.cantidad ?? 0]));
    const diasPeriodo = Math.max(1, Math.ceil((per.fin.getTime() - per.ini.getTime()) / 86_400_000));
    const filas: Fila[] = productos
      .map((x) => {
        const vendidas = vendidoDe.get(x.id) ?? 0;
        return {
          producto: x.nombre, categoria: x.category.nombre, stock: x.stockActual, vendidas,
          diasDeStock: vendidas > 0 ? Math.round(x.stockActual / (vendidas / diasPeriodo)) : null,
          capital: x.stockActual * x.precioCompra,
          estado: vendidas === 0 ? "Sin ventas" : x.stockActual / (vendidas / diasPeriodo) > 180 ? "Muy lento" : "Rota",
        };
      })
      .sort((a, b) => (b.capital as number) - (a.capital as number))
      .sort((a, b) => Number(b.estado === "Sin ventas") - Number(a.estado === "Sin ventas") || 0);
    const parado = suma(filas.filter((f) => f.estado === "Sin ventas").map((f) => f.capital as number));
    return {
      titulo: `Rotación del inventario (${diasPeriodo} días): capital parado ${parado.toLocaleString("es-CO")}`,
      columnas: [col("producto", "Producto"), col("categoria", "Categoría"), col("stock", "Stock", "numero"), col("vendidas", "Vendidas en el período", "numero"), col("diasDeStock", "Días de stock", "numero"), col("capital", "Capital en stock", "moneda"), col("estado", "Estado")],
      filas,
      totales: { producto: "TOTAL", stock: suma(filas.map((f) => f.stock as number)), vendidas: suma(filas.map((f) => f.vendidas as number)), capital: suma(filas.map((f) => f.capital as number)) },
    };
  }

  const productos = await db.product.findMany({
    where: { activo: true, ...(p.categoryId ? { categoryId: p.categoryId } : {}) },
    include: { category: { select: { nombre: true } } },
    orderBy: [{ nombre: "asc" }, { id: "asc" }],
  });
  const etiqueta = { DISPONIBLE: "Disponible", BAJO: "Stock bajo", AGOTADO: "Agotado" } as const;
  const filas: Fila[] = productos
    .map((x) => ({ x, c: calcularProducto(x) }))
    .filter(({ c }) => !p.stock || c.estadoStock === p.stock)
    .map(({ x, c }) => ({
      producto: x.nombre, sku: x.sku, categoria: x.category.nombre, stock: x.stockActual, minimo: x.stockMinimo,
      estado: etiqueta[c.estadoStock], costo: x.precioCompra, precioVenta: x.precioVenta, valorInventario: c.valorInventario,
    }));
  return {
    titulo: "Inventario actual",
    columnas: [col("producto", "Producto"), col("sku", "SKU"), col("categoria", "Categoría"), col("stock", "Stock", "numero"), col("minimo", "Mínimo", "numero"), col("estado", "Estado"), col("costo", "Costo", "moneda"), col("precioVenta", "Precio venta", "moneda"), col("valorInventario", "Valor inventario", "moneda")],
    filas,
    totales: { producto: "TOTAL", stock: suma(filas.map((f) => f.stock as number)), valorInventario: suma(filas.map((f) => f.valorInventario as number)) },
  };
}

// ---------- compras ----------
async function reporteCompras(por: string, per: Periodo): Promise<Parcial> {
  const compras = await db.purchase.findMany({
    where: { estado: "CONFIRMADA", fecha: { gte: per.ini, lte: per.fin } },
    select: { fecha: true, total: true, pagado: true, supplier: { select: { nombre: true } } },
  });
  const fila = (xs: typeof compras) => {
    const total = suma(xs.map((c) => c.total));
    const pagado = suma(xs.map((c) => c.pagado));
    return { compras: xs.length, total, pagado, saldo: total - pagado };
  };
  const columnasNumericas = [col("compras", "Compras", "numero"), col("total", "Total comprado", "moneda"), col("pagado", "Pagado", "moneda"), col("saldo", "Saldo por pagar", "moneda")];
  if (por === "dia") {
    return {
      titulo: "Compras por día",
      columnas: [col("fecha", "Fecha"), ...columnasNumericas],
      filas: [...agrupar(compras, (c) => diaDe(c.fecha)).entries()].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, xs]) => ({ fecha, ...fila(xs) })),
      totales: { fecha: "TOTAL", ...fila(compras) },
    };
  }
  return {
    titulo: "Compras por proveedor",
    columnas: [col("proveedor", "Proveedor"), ...columnasNumericas],
    filas: [...agrupar(compras, (c) => c.supplier.nombre).entries()].map(([proveedor, xs]) => ({ proveedor, ...fila(xs) })).sort((a, b) => b.total - a.total),
    totales: { proveedor: "TOTAL", ...fila(compras) },
  };
}

// ---------- rentabilidad ----------
async function reporteRentabilidad(por: string, per: Periodo): Promise<Parcial> {
  const rango = { gte: per.ini, lte: per.fin };
  const [ventas, gastos] = await Promise.all([
    db.sale.findMany({ where: { estado: "COMPLETADA", fecha: rango }, select: { fecha: true, total: true, ganancia: true } }),
    db.cashEntry.findMany({ where: { esGasto: true, fecha: rango }, select: { fecha: true, valor: true } }),
  ]);
  const clave = por === "mes" ? mesDe : diaDe;
  const periodos = new Map<string, { ventas: number; ganancia: number; gastos: number }>();
  const celda = (k: string) => periodos.get(k) ?? periodos.set(k, { ventas: 0, ganancia: 0, gastos: 0 }).get(k)!;
  for (const v of ventas) {
    const c = celda(clave(v.fecha));
    c.ventas += v.total;
    c.ganancia += v.ganancia;
  }
  for (const g of gastos) celda(clave(g.fecha)).gastos += g.valor;

  const armar = (c: { ventas: number; ganancia: number; gastos: number }) => ({
    ventas: c.ventas, costo: c.ventas - c.ganancia, ganancia: c.ganancia, margen: pct(c.ganancia, c.ventas), gastos: c.gastos, utilidad: c.ganancia - c.gastos,
  });
  const total = { ventas: suma(ventas.map((v) => v.total)), ganancia: suma(ventas.map((v) => v.ganancia)), gastos: suma(gastos.map((g) => g.valor)) };
  return {
    titulo: `Rentabilidad por ${por === "mes" ? "mes" : "día"}`,
    columnas: [col("periodo", por === "mes" ? "Mes" : "Fecha"), col("ventas", "Ventas", "moneda"), col("costo", "Costo de lo vendido", "moneda"), col("ganancia", "Ganancia", "moneda"), col("margen", "Margen %", "porcentaje"), col("gastos", "Gastos", "moneda"), col("utilidad", "Utilidad aproximada", "moneda")],
    filas: [...periodos.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, c]) => ({ periodo: k, ...armar(c) })),
    totales: { periodo: "TOTAL", ...armar(total) },
  };
}

// ---------- gastos ----------
async function reporteGastos(por: string, per: Periodo): Promise<Parcial> {
  if (por === "categoria") {
    const g = await listarGastos({ desde: per.desde, hasta: per.hasta, page: 1, pageSize: 1 });
    return {
      titulo: "Gastos por categoría",
      columnas: [col("categoria", "Categoría"), col("gastos", "Gastos", "numero"), col("total", "Total", "moneda"), col("participacion", "% del total", "porcentaje")],
      filas: g.porCategoria.map((c) => ({ categoria: c.categoria, gastos: c.cantidad, total: c.total, participacion: pct(c.total, g.totalValor) })),
      totales: { categoria: "TOTAL", gastos: suma(g.porCategoria.map((c) => c.cantidad)), total: g.totalValor, participacion: g.totalValor > 0 ? 100 : 0 },
    };
  }
  const gastos = await db.cashEntry.findMany({ where: { esGasto: true, fecha: { gte: per.ini, lte: per.fin } }, select: { fecha: true, valor: true, metodoPago: true } });
  const total = suma(gastos.map((g) => g.valor));
  if (por === "metodo") {
    return {
      titulo: "Gastos por método de pago",
      columnas: [col("metodo", "Método"), col("gastos", "Gastos", "numero"), col("total", "Total", "moneda")],
      filas: [...agrupar(gastos, (g) => g.metodoPago).entries()].map(([m, xs]) => ({ metodo: ETIQUETA_METODO[m] ?? m, gastos: xs.length, total: suma(xs.map((x) => x.valor)) })).sort((a, b) => b.total - a.total),
      totales: { metodo: "TOTAL", gastos: gastos.length, total },
    };
  }
  return {
    titulo: "Gastos por día",
    columnas: [col("fecha", "Fecha"), col("gastos", "Gastos", "numero"), col("total", "Total", "moneda")],
    filas: [...agrupar(gastos, (g) => diaDe(g.fecha)).entries()].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, xs]) => ({ fecha, gastos: xs.length, total: suma(xs.map((x) => x.valor)) })),
    totales: { fecha: "TOTAL", gastos: gastos.length, total },
  };
}
