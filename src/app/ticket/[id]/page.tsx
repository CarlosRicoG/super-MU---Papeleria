import { notFound, redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { obtenerVenta } from "@/modules/ventas/service";
import { AccionesTicket } from "./AccionesTicket";

export const metadata = { title: "Ticket" };

export default async function TicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "ventas.ver_propias")) redirect(rutaInicio(user.role.nombre));

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2_000_000_000) notFound();
  const venta = await obtenerVenta(id, tienePermiso(user.role.nombre, "ventas.ver_todas") ? undefined : user.id).catch(() => null);
  if (!venta) notFound();

  const fecha = venta.fecha.toLocaleString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const linea = <div className="my-2 border-t border-dashed border-neutral-400" />;

  return (
    <div className="min-h-screen bg-neutral-200 py-6 print:bg-white print:py-0">
      <style>{`@page { size: 80mm auto; margin: 0 }`}</style>
      <AccionesTicket auto={(await searchParams).auto === "1"} />
      <div className="relative mx-auto w-[80mm] bg-white p-4 font-mono text-[12px] leading-relaxed text-black shadow-lg print:shadow-none">
        {venta.estado === "ANULADA" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="-rotate-12 border-4 border-red-600 px-3 py-1 text-3xl font-black text-red-600/70">ANULADA</span>
          </div>
        )}
        <div className="text-center">
          <p className="text-xl font-black tracking-tight">SUPER MU</p>
          <p>Papelería</p>
          {process.env.NEGOCIO_NIT && <p>NIT {process.env.NEGOCIO_NIT}</p>}
          {process.env.NEGOCIO_DIRECCION && <p>{process.env.NEGOCIO_DIRECCION}</p>}
          {process.env.NEGOCIO_TELEFONO && <p>Tel. {process.env.NEGOCIO_TELEFONO}</p>}
        </div>
        {linea}
        <p>Ticket N° {String(venta.nro).padStart(6, "0")}</p>
        <p>{fecha}</p>
        <p>Atendió: {venta.user.nombre}</p>
        {venta.customer && <p>Cliente: {venta.customer.nombre}</p>}
        {linea}
        {venta.items.map((i) => (
          <div key={i.id} className="mb-1.5">
            <p className="break-words">{i.product.nombre}</p>
            <div className="flex justify-between">
              <span>{i.cantidad} x {formatCOP(i.precioUnitario)}</span>
              <span>{formatCOP(i.subtotal)}</span>
            </div>
            {i.cantidadDevuelta > 0 && <p className="text-[11px]">(devueltas: {i.cantidadDevuelta})</p>}
          </div>
        ))}
        {linea}
        <div className="flex justify-between"><span>Subtotal</span><span>{formatCOP(venta.subtotal)}</span></div>
        {venta.descuento > 0 && <div className="flex justify-between"><span>Descuento</span><span>-{formatCOP(venta.descuento)}</span></div>}
        <div className="mt-1 flex justify-between text-base font-black"><span>TOTAL</span><span>{formatCOP(venta.total)}</span></div>
        {linea}
        {venta.pagos.map((p) => (
          <div key={p.id} className="flex justify-between"><span>{ETIQUETA_METODO[p.metodo] ?? p.metodo}</span><span>{formatCOP(p.valor)}</span></div>
        ))}
        {venta.pagos.some((p) => p.metodo === "FIADO") && <p className="mt-1 text-center font-bold">** VENTA A CRÉDITO: SALDO PENDIENTE **</p>}
        {linea}
        <p className="text-center">¡Gracias por su compra!</p>
        <p className="text-center text-[11px]">Conserve este ticket para cambios y devoluciones.</p>
      </div>
    </div>
  );
}
