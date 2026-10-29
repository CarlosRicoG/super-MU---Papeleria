import { conApi } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/guard";
import { copiaParaDescargar, nombreRespaldo } from "@/lib/respaldo";

export const dynamic = "force-dynamic";

/** Descarga una copia de la base (incluye datos sensibles: solo administradores). */
export const GET = conApi(async (req) => {
  const u = await requireUser(req, "admin.usuarios");
  const copia = await copiaParaDescargar(db);
  await registrarAuditoria(db, { userId: u.id, accion: "RESPALDO_DESCARGADO", entidad: "Respaldo" });
  return new Response(new Uint8Array(copia), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${nombreRespaldo(new Date())}"`,
      "Cache-Control": "no-store",
    },
  });
});
