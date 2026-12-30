import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { LIMITE_DESCUENTO_CAJERO } from "@/lib/permisos";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import { validarEfectivo } from "@/modules/caja/service";
import { calcularPromos } from "@/lib/promos";
import { promosVigentes } from "@/modules/promociones/service";
import { validarCredito } from "@/modules/clientes/service";
import { costoDeKit, expandirProducto } from "@/modules/inventario/kits";
import { registrarMovimiento } from "@/modules/inventario/service";
import type { CrearVentaInput, DevolucionInput, ListarVentasInput } from "./schema";

const detalleInclude = {
  user: { select: { id: true, nombre: true } },
  cashSession: { select: { id: true, estado: true } },
  customer: { select: { id: true, nombre: true, telefono: true } },
  items: { include: { product: { select: { id: true, nombre: true, sku: true, unidad: true } } }, orderBy: { id: "asc" } },
  pagos: { orderBy: { id: "asc" } },
} satisfies Prisma.SaleInclude;

export async function obtenerVenta(id: number, soloUsuarioId?: number) {
  const v = await db.sale.findUnique({ where: { id }, include: detalleInclude });
  if (!v || (soloUsuarioId !== undefined && v.userId !== soloUsuarioId)) throw new ApiError(404, "Venta no encontrada");
  return v;
}

export async function listarVentas(f: ListarVentasInput, soloUsuarioId?: number) {
  const where: Prisma.SaleWhereInput = {};
  if (soloUsuarioId !== undefined) where.userId = soloUsuarioId;
  if (f.estado) where.estado = f.estado;
  if (f.metodo) where.pagos = { some: { metodo: f.metodo } };
  if (f.q) where.nro = Number(f.q);
  if (f.customerId) where.customerId = f.customerId;
  if (f.desde || f.hasta) {
    where.fecha = { ...(f.desde ? { gte: inicioDelDia(f.desde) } : {}), ...(f.hasta ? { lte: finDelDia(f.hasta) } : {}) };
  }
  const [total, items, suma] = await Promise.all([
    db.sale.count({ where }),
    db.sale.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { user: { select: { id: true, nombre: true } }, pagos: { select: { metodo: true, valor: true } }, _count: { select: { items: true } } },
    }),
    db.sale.aggregate({ where: { ...where, estado: "COMPLETADA" }, _sum: { total: true, ganancia: true } }),
  ]);
  return { items, total, page: f.page, pageSize: f.pageSize, totalVendido: suma._sum.total ?? 0, gananciaTotal: suma._sum.ganancia ?? 0 };
}

export async function crearVenta(actorId: number, input: CrearVentaInput, rol?: string) {
  const ids = input.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, "Hay un producto repetido: junta las cantidades en una sola línea");

  return db.$transaction(async (tx) => {
    if (input.clave) {
      const previa = await tx.sale.findUnique({ where: { claveCobro: input.clave }, select: { id: true, userId: true } });
      if (previa) {
        if (previa.userId !== actorId) throw new ApiError(409, "Esa venta ya fue registrada");
        return tx.sale.findUniqueOrThrow({ where: { id: previa.id }, include: detalleInclude }); // reintento: devuelve la misma venta
      }
    }
    const sesion = await tx.cashSession.findFirst({ where: { userId: actorId, estado: "ABIERTA" } });
    if (!sesion) throw new ApiError(409, "Abre la caja para poder vender");

    const productos = await tx.product.findMany({ where: { id: { in: ids } } });
    if (productos.length !== ids.length) throw new ApiError(400, "Alguno de los productos no existe");
    const porId = new Map(productos.map((p) => [p.id, p]));
    for (const p of productos) {
      if (!p.activo) throw new ApiError(400, `"${p.nombre}" está desactivado y no se puede vender`);
      if (p.tipo !== "VENTA") throw new ApiError(400, `"${p.nombre}" es un insumo y no se vende`);
    }
    for (const i of input.items) {
      const p = porId.get(i.productId)!;
      if (p.stockActual < i.cantidad) throw new ApiError(409, `No hay stock suficiente de "${p.nombre}" (quedan ${p.stockActual})`);
    }

    // El costo de un kit es la suma de lo que cuestan sus componentes hoy.
    const costos = new Map<number, number>();
    for (const p of productos) costos.set(p.id, p.esKit ? await costoDeKit(tx, p.id) : p.precioCompra);
    const lineas = input.items.map((i) => {
      const p = porId.get(i.productId)!;
      return { productId: p.id, cantidad: i.cantidad, precioUnitario: p.precioVenta, costoUnitario: costos.get(p.id)!, subtotal: p.precioVenta * i.cantidad };
    });
    const subtotal = lineas.reduce((s, l) => s + l.subtotal, 0);
    const promo = calcularPromos(
      await promosVigentes(tx),
      lineas.map((l) => ({ productId: l.productId, categoryId: porId.get(l.productId)!.categoryId, cantidad: l.cantidad, precio: l.precioUnitario })),
    );
    if (input.descuento > subtotal - promo.total) throw new ApiError(400, "El descuento no puede ser mayor que el subtotal");
    if (rol === "CAJERO" && input.descuento > (subtotal * LIMITE_DESCUENTO_CAJERO) / 100) {
      throw new ApiError(403, `Un cajero puede dar hasta ${LIMITE_DESCUENTO_CAJERO}% de descuento. Pide autorización a un administrador`);
    }
    const descuentoTotal = input.descuento + promo.total;
    const total = subtotal - descuentoTotal;
    if (total <= 0) throw new ApiError(400, "El total de la venta debe ser mayor que cero");
    const pagado = input.pagos.reduce((s, p) => s + p.valor, 0);
    if (pagado !== total) throw new ApiError(400, `Los pagos (${pagado}) no suman el total (${total})`);
    const fiado = input.pagos.filter((p) => p.metodo === "FIADO").reduce((s, p) => s + p.valor, 0);
    if (input.pagos.filter((p) => p.metodo === "FIADO").length > 1) throw new ApiError(400, "Solo puede haber una línea de fiado");
    if (fiado > 0 && !input.customerId) throw new ApiError(400, "Elige el cliente al que se le fía");
    if (input.customerId) await validarCredito(tx, input.customerId, fiado);
    const costo = lineas.reduce((s, l) => s + l.costoUnitario * l.cantidad, 0);

    const ultimo = await tx.sale.findFirst({ orderBy: { nro: "desc" }, select: { nro: true } });
    const venta = await tx.sale.create({
      data: {
        nro: (ultimo?.nro ?? 0) + 1, userId: actorId, subtotal, descuento: descuentoTotal, descuentoPromo: promo.total, total, ganancia: total - costo,
        estado: "COMPLETADA", cashSessionId: sesion.id, claveCobro: input.clave ?? null, customerId: input.customerId ?? null,
        items: { create: lineas },
        pagos: { create: input.pagos },
      },
    });
    for (const l of lineas) {
      for (const m of await expandirProducto(tx, l.productId, l.cantidad)) {
        await registrarMovimiento(tx, {
          productId: m.productId, tipo: "SALIDA", motivo: "VENTA", cantidad: m.cantidad, costoUnitario: m.costoUnitario,
          userId: actorId, refTipo: "Sale", refId: venta.id,
        });
      }
    }
    if (input.cotizacionId) {
      // Si la venta viene de una cotización abierta, queda marcada como convertida y enlazada.
      const cot = await tx.quote.findUnique({ where: { id: input.cotizacionId } });
      if (cot && cot.estado === "ABIERTA") await tx.quote.update({ where: { id: cot.id }, data: { estado: "CONVERTIDA", saleId: venta.id } });
    }
    await registrarAuditoria(tx, { userId: actorId, accion: "VENTA_CREADA", entidad: "Sale", entidadId: venta.id, detalle: { nro: venta.nro, total, ...(promo.total > 0 ? { promos: promo.aplicadas } : {}) } });
    return tx.sale.findUniqueOrThrow({ where: { id: venta.id }, include: detalleInclude });
  });
}

export async function anularVenta(actorId: number, id: number, motivo: string) {
  return db.$transaction(async (tx) => {
    const v = await tx.sale.findUnique({ where: { id }, include: { items: true, cashSession: { select: { estado: true } } } });
    if (!v) throw new ApiError(404, "Venta no encontrada");
    if (v.estado === "ANULADA") throw new ApiError(409, "La venta ya estaba anulada");
    if (v.items.some((i) => i.cantidadDevuelta > 0)) throw new ApiError(409, "Esta venta ya tiene devoluciones: no se puede anular");
    if (v.cashSession?.estado === "CERRADA") {
      throw new ApiError(409, "La caja de esa venta ya está cerrada: no se puede anular. Registra una devolución en su lugar");
    }
    for (const i of v.items) {
      for (const m of await expandirProducto(tx, i.productId, i.cantidad)) {
        await registrarMovimiento(tx, {
          productId: m.productId, tipo: "ENTRADA", motivo: "ANULACION_VENTA", cantidad: m.cantidad, costoUnitario: m.costoUnitario,
          userId: actorId, refTipo: "Sale", refId: id, observacion: motivo,
        });
      }
    }
    await tx.sale.update({ where: { id }, data: { estado: "ANULADA" } });
    await registrarAuditoria(tx, { userId: actorId, accion: "VENTA_ANULADA", entidad: "Sale", entidadId: id, detalle: { nro: v.nro, total: v.total, motivo } });
    return tx.sale.findUniqueOrThrow({ where: { id }, include: detalleInclude });
  });
}

/** Devolución total o parcial. El dinero sale por el mismo medio con que se pagó la venta (el de mayor valor). */
export async function devolverVenta(actorId: number, id: number, d: DevolucionInput) {
  const repetidas = d.items.map((i) => i.saleItemId);
  if (new Set(repetidas).size !== repetidas.length) throw new ApiError(400, "Hay una línea repetida en la devolución");

  return db.$transaction(async (tx) => {
    const v = await tx.sale.findUnique({ where: { id }, include: { items: true, pagos: true } });
    if (!v) throw new ApiError(404, "Venta no encontrada");
    if (v.estado !== "COMPLETADA") throw new ApiError(409, "La venta está anulada: no admite devoluciones");

    let reembolso = 0;
    const lineas = d.items.map((it) => {
      const linea = v.items.find((x) => x.id === it.saleItemId);
      if (!linea) throw new ApiError(400, "Una de las líneas no pertenece a esta venta");
      const disponible = linea.cantidad - linea.cantidadDevuelta;
      if (it.cantidad > disponible) throw new ApiError(409, `Solo se pueden devolver ${disponible} unidad(es) de esa línea`);
      reembolso += Math.round((linea.precioUnitario * it.cantidad * v.total) / v.subtotal);
      return { linea, cantidad: it.cantidad };
    });

    const principal = [...v.pagos].sort((a, b) => b.valor - a.valor)[0]?.metodo ?? "EFECTIVO";
    let sessionId: number | null = null;
    if (principal === "FIADO") {
      // No hay dinero que devolver: se rebaja la deuda del cliente.
      if (!v.customerId) throw new ApiError(409, "La venta fiada no tiene cliente");
      await tx.customerPayment.create({ data: { customerId: v.customerId, valor: reembolso, metodo: "DEVOLUCION", nota: `Devolución venta #${v.nro}`, userId: actorId } });
    } else if (principal === "EFECTIVO") {
      const sesion = await tx.cashSession.findFirst({ where: { userId: actorId, estado: "ABIERTA" } });
      if (!sesion) throw new ApiError(409, "Abre la caja para devolver dinero en efectivo");
      await validarEfectivo(tx, sesion, reembolso);
      sessionId = sesion.id;
    }

    for (const { linea, cantidad } of lineas) {
      await tx.saleItem.update({ where: { id: linea.id }, data: { cantidadDevuelta: { increment: cantidad } } });
      if (d.reintegraStock) {
        for (const m of await expandirProducto(tx, linea.productId, cantidad)) {
          await registrarMovimiento(tx, {
            productId: m.productId, tipo: "ENTRADA", motivo: "DEVOLUCION_CLIENTE", cantidad: m.cantidad, costoUnitario: m.costoUnitario,
            userId: actorId, refTipo: "Sale", refId: id, observacion: d.motivo,
          });
        }
      }
    }
    if (principal !== "FIADO") {
      await tx.cashEntry.create({
        data: {
          sessionId, tipo: "EGRESO", valor: reembolso, concepto: `Devolución venta #${v.nro}`, categoria: "Devoluciones",
          esGasto: false, metodoPago: principal, userId: actorId,
        },
      });
    }
    await registrarAuditoria(tx, {
      userId: actorId, accion: "DEVOLUCION_REGISTRADA", entidad: "Sale", entidadId: id,
      detalle: { nro: v.nro, reembolso, motivo: d.motivo, reintegraStock: d.reintegraStock, lineas: lineas.map((l) => ({ id: l.linea.id, cantidad: l.cantidad })) },
    });
    return tx.sale.findUniqueOrThrow({ where: { id }, include: detalleInclude });
  });
}

/** Producto vendible por código de barras o SKU exacto (lo que lee el escáner). */
export async function buscarPorCodigo(codigo: string) {
  const c = codigo.trim();
  const p = await db.product.findFirst({
    where: { activo: true, tipo: "VENTA", OR: [{ barcode: c }, { sku: c.toUpperCase() }] },
    include: { category: { select: { id: true, nombre: true } } },
  });
  if (!p) throw new ApiError(404, "No hay un producto activo con ese código");
  return p;
}

/** Los productos que más se han vendido en los últimos 30 días y todavía hay en stock (para la pantalla de venta). */
export async function productosPopulares(limite = 24, ahora = new Date()) {
  const desde = new Date(ahora.getTime() - 30 * 86_400_000);
  const top = await db.saleItem.groupBy({
    by: ["productId"],
    where: { sale: { estado: "COMPLETADA", fecha: { gte: desde } }, product: { activo: true, tipo: "VENTA", stockActual: { gt: 0 } } },
    _sum: { cantidad: true },
    orderBy: { _sum: { cantidad: "desc" } },
    take: limite,
  });
  const productos = await db.product.findMany({
    where: { id: { in: top.map((t) => t.productId) } },
    include: { category: { select: { id: true, nombre: true } } },
  });
  const porId = new Map(productos.map((p) => [p.id, p]));
  return top.flatMap((t) => (porId.has(t.productId) ? [porId.get(t.productId)!] : []));
}
