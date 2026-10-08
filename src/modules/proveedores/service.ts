import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import type { ActualizarProveedorInput, CrearProveedorInput, ListarProveedoresInput } from "./schema";

const norm = (s: string) => s.trim().toLowerCase();

async function validarUnicos(d: { nombre?: string; nit?: string | null }, exceptoId?: number) {
  const todos = await db.supplier.findMany({ select: { id: true, nombre: true, nit: true } });
  const otros = todos.filter((s) => s.id !== exceptoId);
  if (d.nombre !== undefined && otros.some((s) => norm(s.nombre) === norm(d.nombre!))) {
    throw new ApiError(409, "Ya existe un proveedor con ese nombre");
  }
  if (d.nit && otros.some((s) => s.nit && norm(s.nit) === norm(d.nit!))) {
    throw new ApiError(409, "Ya existe un proveedor con ese NIT");
  }
}

/** Total comprado y saldo pendiente por proveedor (solo compras CONFIRMADAS; las anuladas no cuentan). */
async function resumenCompras(ids: number[]) {
  const filas = await db.purchase.findMany({
    where: { estado: "CONFIRMADA", supplierId: { in: ids } },
    select: { supplierId: true, total: true, pagado: true },
  });
  const mapa = new Map<number, { totalComprado: number; saldoPendiente: number; comprasPendientes: number }>();
  for (const f of filas) {
    const r = mapa.get(f.supplierId) ?? { totalComprado: 0, saldoPendiente: 0, comprasPendientes: 0 };
    r.totalComprado += f.total;
    r.saldoPendiente += f.total - f.pagado;
    if (f.total > f.pagado) r.comprasPendientes++;
    mapa.set(f.supplierId, r);
  }
  return mapa;
}

const sinCompras = { totalComprado: 0, saldoPendiente: 0, comprasPendientes: 0 };

export async function listarProveedores(f: ListarProveedoresInput) {
  const where: Prisma.SupplierWhereInput = {};
  if (f.q) {
    where.OR = [
      { nombre: { contains: f.q } },
      { empresa: { contains: f.q } },
      { nit: { contains: f.q } },
      { contacto: { contains: f.q } },
    ];
  }
  if (f.estado !== "todos") where.activo = f.estado === "activo";

  const [total, filas] = await Promise.all([
    db.supplier.count({ where }),
    db.supplier.findMany({ where, orderBy: [{ nombre: "asc" }, { id: "asc" }], skip: (f.page - 1) * f.pageSize, take: f.pageSize }),
  ]);
  const ids = filas.map((s) => s.id);
  const [resumen, productos] = await Promise.all([
    resumenCompras(ids),
    db.product.groupBy({ by: ["supplierId"], where: { supplierId: { in: ids }, activo: true }, _count: true }),
  ]);
  const nProductos = new Map(productos.map((p) => [p.supplierId, p._count]));

  return {
    items: filas.map((s) => ({ ...s, ...(resumen.get(s.id) ?? sinCompras), productos: nProductos.get(s.id) ?? 0 })),
    total,
    page: f.page,
    pageSize: f.pageSize,
  };
}

export async function obtenerProveedor(id: number) {
  const s = await db.supplier.findUnique({ where: { id } });
  if (!s) throw new ApiError(404, "Proveedor no encontrado");
  const [resumen, compras, productos, totalProductos] = await Promise.all([
    resumenCompras([id]),
    db.purchase.findMany({
      where: { supplierId: id },
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      take: 10,
      select: { id: true, fecha: true, nroFactura: true, total: true, pagado: true, estadoPago: true, estado: true },
    }),
    db.product.findMany({
      where: { supplierId: id, activo: true },
      orderBy: { nombre: "asc" },
      take: 8,
      select: { id: true, nombre: true, stockActual: true, stockMinimo: true, unidad: true },
    }),
    db.product.count({ where: { supplierId: id, activo: true } }),
  ]);
  return { ...s, ...(resumen.get(id) ?? sinCompras), compras, productosSuministra: productos, totalProductos };
}

export async function crearProveedor(actorId: number, input: CrearProveedorInput) {
  await validarUnicos({ nombre: input.nombre, nit: input.nit });
  return db.$transaction(async (tx) => {
    const s = await tx.supplier.create({
      data: {
        nombre: input.nombre, empresa: input.empresa ?? null, nit: input.nit ?? null, telefono: input.telefono ?? null,
        whatsapp: input.whatsapp ?? null, correo: input.correo ?? null, direccion: input.direccion ?? null,
        contacto: input.contacto ?? null, notas: input.notas ?? null,
      },
    });
    await registrarAuditoria(tx, { userId: actorId, accion: "PROVEEDOR_CREADO", entidad: "Supplier", entidadId: s.id, detalle: { nombre: s.nombre } });
    return s;
  });
}

export async function actualizarProveedor(actorId: number, id: number, input: ActualizarProveedorInput) {
  if (!(await db.supplier.findUnique({ where: { id }, select: { id: true } }))) throw new ApiError(404, "Proveedor no encontrado");
  await validarUnicos({ nombre: input.nombre, nit: input.nit }, id);
  const data = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Prisma.SupplierUpdateInput;
  return db.$transaction(async (tx) => {
    const s = await tx.supplier.update({ where: { id }, data });
    await registrarAuditoria(tx, { userId: actorId, accion: "PROVEEDOR_ACTUALIZADO", entidad: "Supplier", entidadId: id, detalle: input });
    return s;
  });
}

/** Cifras generales para las tarjetas de la pantalla: activos y deuda total (incluye proveedores desactivados con saldo). */
export async function resumenProveedores() {
  const [activos, compras] = await Promise.all([
    db.supplier.count({ where: { activo: true } }),
    db.purchase.findMany({ where: { estado: "CONFIRMADA" }, select: { supplierId: true, total: true, pagado: true } }),
  ]);
  const deuda = new Map<number, number>();
  for (const c of compras) if (c.total > c.pagado) deuda.set(c.supplierId, (deuda.get(c.supplierId) ?? 0) + c.total - c.pagado);
  return { activos, saldoPendiente: [...deuda.values()].reduce((s, v) => s + v, 0), proveedoresConSaldo: deuda.size };
}
