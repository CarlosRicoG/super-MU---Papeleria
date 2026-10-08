import { Prisma, type Product } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { registrarMovimiento } from "@/modules/inventario/service";
import { calcularProducto } from "./calculos";
import type { ActualizarProductoInput, CrearProductoInput, ListarProductosInput } from "./schema";

type Cliente = Prisma.TransactionClient | typeof db;

const include = { category: { select: { id: true, nombre: true } } } satisfies Prisma.ProductInclude;

export { calcularProducto };

/** Cifras para las tarjetas de la pantalla de productos (solo productos activos). */
export async function resumenProductos() {
  const activos = await db.product.findMany({
    where: { activo: true },
    select: { precioCompra: true, precioVenta: true, stockActual: true, stockMinimo: true },
  });
  let agotados = 0;
  let bajos = 0;
  let valorInventario = 0;
  for (const p of activos) {
    const c = calcularProducto(p);
    if (c.estadoStock === "AGOTADO") agotados++;
    if (c.estadoStock === "BAJO") bajos++;
    valorInventario += c.valorInventario;
  }
  return { total: activos.length, agotados, bajos, valorInventario };
}

export const presentar = <T extends Product>(p: T) => ({ ...p, ...calcularProducto(p) });

export const esErrorUnico = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

async function validarUnicos(c: Cliente, d: { sku?: string | null; barcode?: string | null }, exceptoId?: number) {
  const fuera = exceptoId ? { NOT: { id: exceptoId } } : {};
  if (d.sku && (await c.product.findFirst({ where: { sku: d.sku, ...fuera }, select: { id: true } }))) {
    throw new ApiError(409, "Ya existe un producto con ese SKU");
  }
  if (d.barcode && (await c.product.findFirst({ where: { barcode: d.barcode, ...fuera }, select: { id: true } }))) {
    throw new ApiError(409, "Ya existe un producto con ese código de barras");
  }
}

async function validarRelaciones(c: Cliente, d: { categoryId?: number; supplierId?: number | null }) {
  if (d.categoryId !== undefined) {
    const cat = await c.category.findUnique({ where: { id: d.categoryId } });
    if (!cat || !cat.activo) throw new ApiError(400, "La categoría no existe o está desactivada");
  }
  if (d.supplierId) {
    if (!(await c.supplier.findUnique({ where: { id: d.supplierId }, select: { id: true } }))) {
      throw new ApiError(400, "El proveedor no existe");
    }
  }
}

export async function listarProductos(f: ListarProductosInput) {
  const where: Prisma.ProductWhereInput = {};
  if (f.q) {
    where.OR = [
      { nombre: { contains: f.q } },
      { sku: { contains: f.q } },
      { barcode: { contains: f.q } },
      { marca: { contains: f.q } },
    ];
  }
  if (f.categoryId) where.categoryId = f.categoryId;
  if (f.tipo) where.tipo = f.tipo;
  if (f.estado !== "todos") where.activo = f.estado === "activo";
  if (f.stock) {
    const minimo = db.product.fields.stockMinimo;
    where.AND = [
      f.stock === "AGOTADO"
        ? { stockActual: { lte: 0 } }
        : f.stock === "BAJO"
          ? { stockActual: { gt: 0, lte: minimo } }
          : { stockActual: { gt: 0 } },
      ...(f.stock === "DISPONIBLE" ? [{ stockActual: { gt: minimo } }] : []),
    ];
  }

  const columna = { nombre: "nombre", stock: "stockActual", precio: "precioVenta", compra: "precioCompra" } as const;
  const [total, items] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      include,
      orderBy: [{ [columna[f.orden]]: f.dir }, { id: "asc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
  ]);
  return { items: items.map(presentar), total, page: f.page, pageSize: f.pageSize };
}

export async function obtenerProducto(id: number) {
  const p = await db.product.findUnique({ where: { id }, include });
  if (!p) throw new ApiError(404, "Producto no encontrado");
  return presentar(p);
}

export async function crearProducto(actorId: number, input: CrearProductoInput) {
  await validarRelaciones(db, input);
  await validarUnicos(db, input);
  const precioCompra = input.precioCompra ?? 0;
  const stockInicial = input.stockInicial ?? 0;

  try {
    return await db.$transaction(async (tx) => {
      const creado = await tx.product.create({
        data: {
          nombre: input.nombre,
          categoryId: input.categoryId,
          sku: input.sku ?? null,
          barcode: input.barcode ?? null,
          marca: input.marca ?? null,
          descripcion: input.descripcion ?? null,
          imagenUrl: input.imagenUrl ?? null,
          tipo: input.tipo ?? "VENTA",
          precioCompra,
          precioVenta: input.precioVenta ?? 0,
          stockMinimo: input.stockMinimo ?? 0,
          unidad: input.unidad ?? "und",
          supplierId: input.supplierId ?? null,
        },
      });
      if (stockInicial > 0) {
        await registrarMovimiento(tx, {
          productId: creado.id, tipo: "ENTRADA", motivo: "INVENTARIO_INICIAL", cantidad: stockInicial,
          costoUnitario: precioCompra, userId: actorId,
        });
      }
      await registrarAuditoria(tx, {
        userId: actorId, accion: "PRODUCTO_CREADO", entidad: "Product", entidadId: creado.id,
        detalle: { nombre: creado.nombre, sku: creado.sku, stockInicial },
      });
      return presentar((await tx.product.findUniqueOrThrow({ where: { id: creado.id }, include })));
    });
  } catch (e) {
    if (esErrorUnico(e)) throw new ApiError(409, "Ya existe un producto con ese SKU o código de barras");
    throw e;
  }
}

export async function actualizarProducto(actorId: number, id: number, input: ActualizarProductoInput) {
  const actual = await db.product.findUnique({ where: { id } });
  if (!actual) throw new ApiError(404, "Producto no encontrado");

  await validarRelaciones(db, {
    categoryId: input.categoryId !== undefined && input.categoryId !== actual.categoryId ? input.categoryId : undefined,
    supplierId: input.supplierId !== undefined && input.supplierId !== actual.supplierId ? input.supplierId : undefined,
  });
  await validarUnicos(db, { sku: input.sku, barcode: input.barcode }, id);

  const data = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Prisma.ProductUncheckedUpdateInput;

  try {
    return await db.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data });
      await registrarAuditoria(tx, {
        userId: actorId, accion: "PRODUCTO_ACTUALIZADO", entidad: "Product", entidadId: id, detalle: input,
      });
      return presentar(await tx.product.findUniqueOrThrow({ where: { id }, include }));
    });
  } catch (e) {
    if (esErrorUnico(e)) throw new ApiError(409, "Ya existe un producto con ese SKU o código de barras");
    throw e;
  }
}
