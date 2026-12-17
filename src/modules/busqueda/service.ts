import { db } from "@/lib/db";

const LIMITE = 6;

/** Búsqueda global (Ctrl+K): productos activos, proveedores, clientes, ventas por número y compras por factura. */
export async function buscarGlobal(consulta: string) {
  const q = consulta.trim().replace(/^#/, "");
  if (q.length < 2) return { productos: [], proveedores: [], clientes: [], ventas: [], compras: [] };
  const nro = /^\d{1,9}$/.test(q) ? Number(q) : null;

  const [productos, proveedores, clientes, ventas, compras] = await Promise.all([
    db.product.findMany({
      where: { activo: true, OR: [{ nombre: { contains: q } }, { sku: { contains: q } }, { barcode: { contains: q } }, { marca: { contains: q } }] },
      select: { id: true, nombre: true, sku: true, precioVenta: true, stockActual: true, unidad: true },
      orderBy: { nombre: "asc" },
      take: LIMITE,
    }),
    db.supplier.findMany({
      where: { activo: true, OR: [{ nombre: { contains: q } }, { empresa: { contains: q } }, { nit: { contains: q } }] },
      select: { id: true, nombre: true, empresa: true },
      orderBy: { nombre: "asc" },
      take: LIMITE,
    }),
    db.customer.findMany({
      where: { activo: true, OR: [{ nombre: { contains: q } }, { documento: { contains: q } }, { telefono: { contains: q } }] },
      select: { id: true, nombre: true, telefono: true },
      orderBy: { nombre: "asc" },
      take: LIMITE,
    }),
    nro === null
      ? Promise.resolve([])
      : db.sale.findMany({ where: { nro }, select: { id: true, nro: true, total: true, fecha: true, estado: true }, take: LIMITE }),
    db.purchase.findMany({
      where: { nroFactura: { contains: q } },
      select: { id: true, nroFactura: true, total: true, estado: true, supplier: { select: { nombre: true } } },
      orderBy: { id: "desc" },
      take: LIMITE,
    }),
  ]);
  return { productos, proveedores, clientes, ventas, compras };
}

export type ResultadosBusqueda = Awaited<ReturnType<typeof buscarGlobal>>;
