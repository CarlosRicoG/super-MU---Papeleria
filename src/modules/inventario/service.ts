import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import { recalcularKits } from "./kits";
import type { AjusteManualInput, ConteoFisicoInput, ConteoMasivoInput, ListarMovimientosInput } from "./schema";

export type DatosMovimiento = {
  productId: number;
  tipo: "ENTRADA" | "SALIDA";
  motivo: string;
  cantidad: number;
  costoUnitario?: number;
  userId: number;
  refTipo?: string;
  refId?: number;
  observacion?: string;
  permitirNegativo?: boolean;
};

/**
 * Única vía para cambiar el stock: crea el movimiento y actualiza `stockActual` juntos.
 * Debe llamarse dentro de una transacción (`db.$transaction`).
 */
export async function registrarMovimiento(tx: Prisma.TransactionClient, d: DatosMovimiento) {
  if (!Number.isInteger(d.cantidad) || d.cantidad <= 0) {
    throw new ApiError(400, "La cantidad debe ser un número entero mayor que cero");
  }

  const producto = await tx.product.findUnique({ where: { id: d.productId }, select: { id: true, esKit: true } });
  if (!producto) throw new ApiError(404, "Producto no encontrado");
  if (producto.esKit) throw new ApiError(409, "Un kit no tiene movimientos propios: su stock sale del de sus componentes");

  if (d.tipo === "ENTRADA") {
    await tx.product.update({ where: { id: d.productId }, data: { stockActual: { increment: d.cantidad } } });
  } else if (d.permitirNegativo) {
    await tx.product.update({ where: { id: d.productId }, data: { stockActual: { decrement: d.cantidad } } });
  } else {
    // Descuento condicional y atómico: nunca deja el stock por debajo de cero.
    const { count } = await tx.product.updateMany({
      where: { id: d.productId, stockActual: { gte: d.cantidad } },
      data: { stockActual: { decrement: d.cantidad } },
    });
    if (count === 0) throw new ApiError(409, "No hay stock suficiente");
  }

  await recalcularKits(tx, [d.productId]);

  return tx.inventoryMovement.create({
    data: {
      productId: d.productId,
      tipo: d.tipo,
      motivo: d.motivo,
      cantidad: d.cantidad,
      costoUnitario: d.costoUnitario ?? 0,
      userId: d.userId,
      refTipo: d.refTipo ?? null,
      refId: d.refId ?? null,
      observacion: d.observacion ?? null,
    },
  });
}

// ---------- ajustes manuales ----------

/** Entrada o salida manual con motivo y observación. Todo en una transacción (movimiento + stock + auditoría). */
export async function ajustarInventario(actorId: number, d: AjusteManualInput) {
  return db.$transaction(async (tx) => {
    const p = await tx.product.findUnique({ where: { id: d.productId } });
    if (!p) throw new ApiError(404, "Producto no encontrado");
    const movimiento = await registrarMovimiento(tx, {
      productId: p.id, tipo: d.tipo, motivo: d.motivo, cantidad: d.cantidad, costoUnitario: p.precioCompra,
      userId: actorId, observacion: d.observacion,
    });
    await registrarAuditoria(tx, {
      userId: actorId, accion: "AJUSTE_INVENTARIO", entidad: "Product", entidadId: p.id,
      detalle: { tipo: d.tipo, motivo: d.motivo, cantidad: d.cantidad, observacion: d.observacion },
    });
    const { stockActual } = await tx.product.findUniqueOrThrow({ where: { id: p.id }, select: { stockActual: true } });
    return { movimiento, stockAnterior: p.stockActual, stockNuevo: stockActual };
  });
}

/** Conteo físico: lleva el stock a la cantidad contada generando el movimiento por la diferencia. */
export async function ajustarPorConteo(actorId: number, d: ConteoFisicoInput) {
  return db.$transaction(async (tx) => {
    const p = await tx.product.findUnique({ where: { id: d.productId } });
    if (!p) throw new ApiError(404, "Producto no encontrado");
    const diferencia = d.stockContado - p.stockActual;
    if (diferencia === 0) throw new ApiError(400, "El conteo coincide con el stock actual: no hay nada que ajustar");
    const movimiento = await registrarMovimiento(tx, {
      productId: p.id, tipo: diferencia > 0 ? "ENTRADA" : "SALIDA", motivo: diferencia > 0 ? "AJUSTE_POSITIVO" : "AJUSTE_NEGATIVO",
      cantidad: Math.abs(diferencia), costoUnitario: p.precioCompra, userId: actorId, observacion: d.observacion, permitirNegativo: true,
    });
    await registrarAuditoria(tx, {
      userId: actorId, accion: "AJUSTE_INVENTARIO", entidad: "Product", entidadId: p.id,
      detalle: { conteo: d.stockContado, stockAnterior: p.stockActual, observacion: d.observacion },
    });
    return { movimiento, stockAnterior: p.stockActual, stockNuevo: d.stockContado };
  });
}

/**
 * Conteo físico de varios productos a la vez. Todo o nada: si uno falla no se ajusta ninguno.
 * Compara contra el stock de AHORA (no el que se veía al contar) y omite los que ya coinciden.
 */
export async function ajustarConteoMasivo(actorId: number, d: ConteoMasivoInput) {
  const ids = d.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, "Hay productos repetidos en el conteo");
  return db.$transaction(async (tx) => {
    const productos = await tx.product.findMany({ where: { id: { in: ids } } });
    const porId = new Map(productos.map((p) => [p.id, p]));
    let ajustados = 0;
    let unidades = 0;
    let valor = 0;
    for (const it of d.items) {
      const p = porId.get(it.productId);
      if (!p) throw new ApiError(404, `Producto ${it.productId} no encontrado`);
      if (p.esKit) throw new ApiError(400, `"${p.nombre}" es un kit: su stock sale de sus componentes`);
      const diferencia = it.stockContado - p.stockActual;
      if (diferencia === 0) continue;
      await registrarMovimiento(tx, {
        productId: p.id, tipo: diferencia > 0 ? "ENTRADA" : "SALIDA", motivo: diferencia > 0 ? "AJUSTE_POSITIVO" : "AJUSTE_NEGATIVO",
        cantidad: Math.abs(diferencia), costoUnitario: p.precioCompra, userId: actorId, observacion: d.observacion, permitirNegativo: true,
      });
      ajustados++;
      unidades += diferencia;
      valor += diferencia * p.precioCompra;
    }
    await registrarAuditoria(tx, {
      userId: actorId, accion: "CONTEO_FISICO", entidad: "Product", entidadId: null,
      detalle: { productos: ajustados, unidades, valor, observacion: d.observacion },
    });
    return { ajustados, unidades, valor };
  });
}

/** Productos que se pueden contar (sin kits), con lo que el sistema cree que hay. */
export async function productosParaConteo() {
  return db.product.findMany({
    where: { activo: true, esKit: false },
    orderBy: [{ category: { nombre: "asc" } }, { nombre: "asc" }],
    select: { id: true, nombre: true, sku: true, stockActual: true, precioCompra: true, unidad: true, category: { select: { nombre: true } } },
  });
}

// ---------- historial ----------

export async function listarMovimientos(f: ListarMovimientosInput) {
  const where: Prisma.InventoryMovementWhereInput = {};
  if (f.productId) where.productId = f.productId;
  if (f.tipo) where.tipo = f.tipo;
  if (f.motivo) where.motivo = f.motivo;
  if (f.q) {
    where.product = { OR: [{ nombre: { contains: f.q } }, { sku: { contains: f.q } }, { barcode: { contains: f.q } }] };
  }
  if (f.desde || f.hasta) {
    where.fecha = { ...(f.desde ? { gte: inicioDelDia(f.desde) } : {}), ...(f.hasta ? { lte: finDelDia(f.hasta) } : {}) };
  }
  const [total, items] = await Promise.all([
    db.inventoryMovement.count({ where }),
    db.inventoryMovement.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { product: { select: { id: true, nombre: true, sku: true, unidad: true } }, user: { select: { id: true, nombre: true } } },
    }),
  ]);
  return { items, total, page: f.page, pageSize: f.pageSize };
}

// ---------- alertas de reposición ----------

/** Productos activos en o por debajo de su mínimo, agrupados por proveedor, con cantidad sugerida (hasta 3× el mínimo). */
export async function alertasReposicion() {
  const productos = await db.product.findMany({
    where: { activo: true, stockActual: { lte: db.product.fields.stockMinimo } },
    include: { supplier: { select: { id: true, nombre: true, telefono: true, whatsapp: true, contacto: true } } },
  });

  type Fila = { id: number; nombre: string; sku: string | null; stockActual: number; stockMinimo: number; unidad: string; precioCompra: number; sugerido: number; costoEstimado: number; estado: "AGOTADO" | "BAJO" };
  const grupos = new Map<number | null, { proveedor: (typeof productos)[number]["supplier"]; productos: Fila[] }>();
  for (const p of productos) {
    const sugerido = Math.max(1, p.stockMinimo * 3 - p.stockActual);
    const fila: Fila = {
      id: p.id, nombre: p.nombre, sku: p.sku, stockActual: p.stockActual, stockMinimo: p.stockMinimo, unidad: p.unidad,
      precioCompra: p.precioCompra, sugerido, costoEstimado: sugerido * p.precioCompra, estado: p.stockActual <= 0 ? "AGOTADO" : "BAJO",
    };
    const clave = p.supplierId ?? null;
    const g = grupos.get(clave) ?? { proveedor: p.supplier, productos: [] };
    g.productos.push(fila);
    grupos.set(clave, g);
  }

  const orden = (a: Fila, b: Fila) =>
    Number(b.estado === "AGOTADO") - Number(a.estado === "AGOTADO") ||
    a.stockActual / Math.max(a.stockMinimo, 1) - b.stockActual / Math.max(b.stockMinimo, 1) ||
    a.nombre.localeCompare(b.nombre, "es");

  const lista = [...grupos.values()].map((g) => {
    const filas = g.productos.sort(orden);
    return {
      proveedor: g.proveedor,
      productos: filas,
      agotados: filas.filter((f) => f.estado === "AGOTADO").length,
      bajos: filas.filter((f) => f.estado === "BAJO").length,
      totalEstimado: filas.reduce((s, f) => s + f.costoEstimado, 0),
    };
  });
  lista.sort(
    (a, b) =>
      Number(a.proveedor === null) - Number(b.proveedor === null) ||
      b.agotados - a.agotados ||
      b.productos.length - a.productos.length ||
      (a.proveedor?.nombre ?? "").localeCompare(b.proveedor?.nombre ?? "", "es"),
  );

  const agotados = productos.filter((p) => p.stockActual <= 0).length;
  return {
    grupos: lista,
    resumen: {
      agotados,
      bajos: productos.length - agotados,
      productos: productos.length,
      proveedores: lista.filter((g) => g.proveedor !== null).length,
      sinProveedor: lista.find((g) => g.proveedor === null)?.productos.length ?? 0,
    },
  };
}
