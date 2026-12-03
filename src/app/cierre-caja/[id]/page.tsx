import { notFound, redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { obtenerSesion } from "@/modules/caja/service";
import { AccionesTicket } from "../../ticket/[id]/AccionesTicket";

export const metadata = { title: "Cierre de caja" };

const fechaHora = (d: Date) => d.toLocaleString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Comprobante de cierre de caja en formato de tiquete de 80 mm, para imprimir y archivar. */
export default async function CierreCajaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "caja.operar")) redirect(rutaInicio(user.role.nombre));

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2_000_000_000) notFound();
  const datos = await obtenerSesion(id).catch(() => null);
  if (!datos) notFound();
  const { session: s, resumen: r } = datos;

  const linea = <div className="my-2 border-t border-dashed border-neutral-400" />;
  const fila = (etiqueta: string, valor: string, fuerte = false) => (
    <div className={`flex justify-between gap-2 ${fuerte ? "font-black" : ""}`}><span>{etiqueta}</span><span>{valor}</span></div>
  );

  return (
    <div className="min-h-screen bg-neutral-200 py-6 print:bg-white print:py-0">
      <style>{`@page { size: 80mm auto; margin: 0 }`}</style>
      <AccionesTicket auto={(await searchParams).auto === "1"} />
      <div className="mx-auto w-[80mm] bg-white p-4 font-mono text-[12px] leading-relaxed text-black shadow-lg print:shadow-none">
        <div className="text-center">
          <p className="text-xl font-black tracking-tight">SUPER MU</p>
          <p className="font-bold">CIERRE DE CAJA #{s.id}</p>
          {s.estado === "ABIERTA" && <p className="font-bold">(turno abierto: aún sin cerrar)</p>}
        </div>
        {linea}
        {fila("Cajero", s.user.nombre)}
        {fila("Apertura", fechaHora(s.abiertaEn))}
        {s.cerradaEn && fila("Cierre", fechaHora(s.cerradaEn))}
        {linea}

        <p className="font-bold">VENTAS DEL TURNO ({r.ventas})</p>
        {r.ventasPorMetodo.length === 0 ? <p>Sin ventas</p> : r.ventasPorMetodo.map((m) => fila(ETIQUETA_METODO[m.metodo] ?? m.metodo, formatCOP(m.total)))}
        {linea}

        <p className="font-bold">EFECTIVO</p>
        {fila("Base inicial", formatCOP(s.montoInicial))}
        {fila("+ Ventas en efectivo", formatCOP(r.efectivoVentas))}
        {fila("+ Ingresos", formatCOP(r.ingresos))}
        {fila("− Gastos y egresos", formatCOP(r.egresos))}
        {fila("− Retiros", formatCOP(r.retiros))}
        {linea}
        {fila("Debería haber", formatCOP(r.efectivoEsperado), true)}
        {s.estado === "CERRADA" && (
          <>
            {fila("Contado", formatCOP(s.efectivoContado ?? 0), true)}
            {fila(s.diferencia === 0 ? "Diferencia" : (s.diferencia ?? 0) > 0 ? "Sobrante" : "Faltante", formatCOP(Math.abs(s.diferencia ?? 0)), true)}
          </>
        )}

        {s.entries.length > 0 && (
          <>
            {linea}
            <p className="font-bold">MOVIMIENTOS ({s.entries.length})</p>
            {s.entries.map((m) => fila(`${m.tipo === "INGRESO" ? "+" : "−"} ${m.concepto}`.slice(0, 26), formatCOP(m.valor)))}
          </>
        )}

        <div className="mt-8 space-y-6">
          <div className="border-t border-neutral-500 pt-1 text-center">Firma del cajero</div>
          <div className="border-t border-neutral-500 pt-1 text-center">Firma de quien recibe</div>
        </div>
        <p className="mt-4 text-center text-[10px]">Impreso el {fechaHora(new Date())}</p>
      </div>
    </div>
  );
}
