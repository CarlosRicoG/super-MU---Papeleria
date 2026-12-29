import { notFound, redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { datosNegocio } from "@/lib/negocio";
import { formatCOP } from "@/lib/money";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { obtenerCotizacion } from "@/modules/cotizaciones/service";
import { AccionesTicket } from "../../ticket/[id]/AccionesTicket";

export const metadata = { title: "Cotización" };
export const dynamic = "force-dynamic";

const fecha = (d: Date) => d.toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" });

/** Cotización en hoja tamaño carta, lista para imprimir o guardar como PDF. */
export default async function CotizacionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "ventas.crear")) redirect(rutaInicio(user.role.nombre));
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2_000_000_000) notFound();
  const q = await obtenerCotizacion(id).catch(() => null);
  if (!q) notFound();
  const n = datosNegocio();

  return (
    <div className="min-h-screen bg-neutral-200 py-6 print:bg-white print:py-0">
      <AccionesTicket auto={(await searchParams).auto === "1"} />
      <div className="mx-auto w-[190mm] max-w-full bg-white p-8 text-sm text-black shadow-lg print:shadow-none">
        <div className="flex items-start justify-between border-b pb-4">
          <div>
            <p className="text-2xl font-black">{n.nombre}</p>
            {[n.direccion, n.ciudad].filter(Boolean).length > 0 && <p>{[n.direccion, n.ciudad].filter(Boolean).join(", ")}</p>}
            {n.telefono && <p>Tel. {n.telefono}</p>}
          </div>
          <div className="text-right">
            <p className="text-lg font-bold">COTIZACIÓN N° {String(q.nro).padStart(4, "0")}</p>
            <p>{fecha(q.fecha)}</p>
            <p className="font-semibold">Válida hasta el {fecha(q.vigenteHasta)}</p>
          </div>
        </div>
        <p className="my-4 text-base"><span className="text-neutral-500">Para: </span><b>{q.cliente}</b></p>
        <table className="w-full border-collapse">
          <thead><tr className="border-y text-left"><th className="py-1.5">Producto</th><th className="text-right">Cant.</th><th className="text-right">Precio unit.</th><th className="text-right">Subtotal</th></tr></thead>
          <tbody>
            {q.items.map((i) => (
              <tr key={i.id} className="border-b"><td className="py-1.5">{i.nombre}</td><td className="text-right">{i.cantidad}</td><td className="text-right">{formatCOP(i.precioUnitario)}</td><td className="text-right">{formatCOP(i.subtotal)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 ml-auto flex w-64 justify-between border-t pt-1 text-lg font-black"><span>TOTAL</span><span>{formatCOP(q.total)}</span></div>
        {q.notas && <p className="mt-6"><b>Notas: </b>{q.notas}</p>}
        <p className="mt-10 text-center text-xs text-neutral-500">Precios sujetos a disponibilidad de inventario. Cotización elaborada por {q.user.nombre}.</p>
      </div>
    </div>
  );
}
