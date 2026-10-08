import type { Prisma, PrismaClient } from "@prisma/client";

type Cliente = PrismaClient | Prisma.TransactionClient;

export async function registrarAuditoria(
  cliente: Cliente,
  e: { userId?: number | null; accion: string; entidad: string; entidadId?: number | null; detalle?: unknown },
) {
  await cliente.auditLog.create({
    data: {
      userId: e.userId ?? null,
      accion: e.accion,
      entidad: e.entidad,
      entidadId: e.entidadId ?? null,
      detalle: e.detalle === undefined ? null : JSON.stringify(e.detalle),
    },
  });
}
