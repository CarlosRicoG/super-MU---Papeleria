import { db } from "@/lib/db";

export type GrupoAgenda = "VENCIDA" | "HOY" | "SEMANA" | "MES" | "LUEGO";
const GRUPOS: GrupoAgenda[] = ["VENCIDA", "HOY", "SEMANA", "MES", "LUEGO"];

const pad = (n: number) => String(n).padStart(2, "0");
const clave = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const diaLocal = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const DIA_MS = 24 * 60 * 60 * 1000;

function grupoDe(dias: number): GrupoAgenda {
  if (dias < 0) return "VENCIDA";
  if (dias === 0) return "HOY";
  if (dias <= 7) return "SEMANA";
  if (dias <= 30) return "MES";
  return "LUEGO";
}

/**
 * Cronograma de pagos a proveedores: compras confirmadas con saldo, ordenadas por vencimiento.
 * Sin vencimiento guardado se asume fecha de la compra + 30 días. `dias` es negativo si ya se pasó.
 */
export async function agendaPagos(ahora: Date = new Date()) {
  const compras = await db.purchase.findMany({
    where: { estado: "CONFIRMADA" },
    select: { id: true, fecha: true, vencimiento: true, total: true, pagado: true, nroFactura: true, supplier: { select: { id: true, nombre: true, telefono: true } } },
  });
  const hoy = diaLocal(ahora);
  const items = compras
    .filter((c) => c.total > c.pagado)
    .map((c) => {
      const venc = c.vencimiento ? diaLocal(c.vencimiento) : new Date(c.fecha.getFullYear(), c.fecha.getMonth(), c.fecha.getDate() + 30);
      const dias = Math.round((venc.getTime() - hoy.getTime()) / DIA_MS);
      return {
        id: c.id,
        proveedorId: c.supplier.id,
        proveedor: c.supplier.nombre,
        telefono: c.supplier.telefono,
        nroFactura: c.nroFactura,
        total: c.total,
        saldo: c.total - c.pagado,
        vencimiento: clave(venc),
        dias,
        grupo: grupoDe(dias),
      };
    })
    .sort((a, b) => a.vencimiento.localeCompare(b.vencimiento) || a.id - b.id);

  const totales = { VENCIDA: 0, HOY: 0, SEMANA: 0, MES: 0, LUEGO: 0, total: 0 };
  for (const i of items) {
    totales[i.grupo] += i.saldo;
    totales.total += i.saldo;
  }
  return { items, totales, grupos: GRUPOS };
}

export type AgendaPagos = Awaited<ReturnType<typeof agendaPagos>>;
