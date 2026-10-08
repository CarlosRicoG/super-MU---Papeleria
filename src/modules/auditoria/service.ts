import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { finDelDia, inicioDelDia } from "@/lib/zod-utils";
import type { ListarAuditoriaInput } from "./schema";

/** El detalle se guarda como texto JSON; si por alguna razón no lo es, se muestra tal cual. */
function leerDetalle(texto: string | null): unknown {
  if (texto === null) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

export async function listarAuditoria(f: ListarAuditoriaInput) {
  const where: Prisma.AuditLogWhereInput = {};
  if (f.accion) where.accion = f.accion;
  if (f.entidad) where.entidad = f.entidad;
  if (f.userId) where.userId = f.userId;
  if (f.q) where.OR = [{ accion: { contains: f.q } }, { entidad: { contains: f.q } }, { detalle: { contains: f.q } }];
  if (f.desde || f.hasta) {
    where.fecha = { ...(f.desde ? { gte: inicioDelDia(f.desde) } : {}), ...(f.hasta ? { lte: finDelDia(f.hasta) } : {}) };
  }

  const [total, filas, acciones, entidades, usuarios] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { user: { select: { id: true, nombre: true } } },
    }),
    db.auditLog.findMany({ distinct: ["accion"], select: { accion: true }, orderBy: { accion: "asc" } }),
    db.auditLog.findMany({ distinct: ["entidad"], select: { entidad: true }, orderBy: { entidad: "asc" } }),
    db.user.findMany({ select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
  ]);
  return {
    items: filas.map((l) => ({ ...l, detalle: leerDetalle(l.detalle) })),
    total,
    page: f.page,
    pageSize: f.pageSize,
    acciones: acciones.map((a) => a.accion),
    entidades: entidades.map((e) => e.entidad),
    usuarios,
  };
}
