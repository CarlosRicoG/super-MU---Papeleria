import { notFound, redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { datosNegocio } from "@/lib/negocio";
import { formatCOP } from "@/lib/money";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { obtenerCliente } from "@/modules/clientes/service";
import { AccionesTicket } from "../../ticket/[id]/AccionesTicket";

export const metadata = { title: "Estado de cuenta" };
export const dynamic = "force-dynamic";

const fecha = (d: Date) => d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Estado de cuenta del cliente: lo fiado, lo abonado y lo que debe, para imprimir o guardar en PDF. */
export default async function EstadoCuentaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "clientes.gestionar")) redirect(rutaInicio(user.role.nombre));
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || id > 2_000_000_000) notFound();
  const c = await obtenerCliente(id).catch(() => null);
  if (!c) notFound();
  const negocio = datosNegocio();

  // Movimientos mezclados y ordenados por fecha, del más viejo al más nuevo.
  const movimientos = [
    ...c.ventasFiadas.map((v) => ({ fecha: v.fecha, texto: `Venta #${v.nro} a crédito`, cargo: v.fiado, abono: 0 })),
    ...c.abonos.map((a) => ({ fecha: a.fecha, texto: a.metodo === "DEVOLUCION" ? "Devolución" : `Abono (${ETIQUETA_METODO[a.metodo] ?? a.metodo})`, cargo: 0, abono: a.valor })),
  ].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  // Si hay más de 50 movimientos, el saldo corrido arranca desde lo que quedó fuera de la lista.
  const corridoInicial = c.saldo - movimientos.reduce((s, m) => s + m.cargo - m.abono, 0);
  let corrido = corridoInicial;
  const filas = movimientos.map((m) => ({ ...m, saldo: (corrido += m.cargo - m.abono) }));

  return (
    <div className="min-h-screen bg-neutral-200 py-6 print:bg-white print:py-0">
      <AccionesTicket auto={(await searchParams).auto === "1"} />
      <div className="mx-auto w-[190mm] max-w-full bg-white p-8 text-sm text-black shadow-lg print:shadow-none">
        <div className="flex items-start justify-between border-b pb-4">
          <div>
            <p className="text-2xl font-black">{negocio.nombre}</p>
            {negocio.telefono && <p>Tel. {negocio.telefono}</p>}
          </div>
          <div className="text-right">
            <p className="text-lg font-bold">ESTADO DE CUENTA</p>
            <p>{fecha(new Date())}</p>
          </div>
        </div>
        <div className="my-4">
          <p className="text-lg font-bold">{c.nombre}</p>
          <p>{[c.documento && `Doc. ${c.documento}`, c.telefono].filter(Boolean).join(" · ")}</p>
        </div>
        <table className="w-full border-collapse">
          <thead>
            {corridoInicial !== 0 && <tr><td colSpan={4} className="py-1.5 text-neutral-500">Saldo de movimientos anteriores</td><td className="text-right">{formatCOP(corridoInicial)}</td></tr>}
            <tr className="border-y text-left"><th className="py-1.5">Fecha</th><th>Detalle</th><th className="text-right">Cargo</th><th className="text-right">Abono</th><th className="text-right">Saldo</th></tr>
          </thead>
          <tbody>
            {filas.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-neutral-500">Sin movimientos</td></tr>}
            {filas.map((f, i) => (
              <tr key={i} className="border-b">
                <td className="py-1.5">{fecha(f.fecha)}</td>
                <td>{f.texto}</td>
                <td className="text-right">{f.cargo ? formatCOP(f.cargo) : ""}</td>
                <td className="text-right">{f.abono ? formatCOP(f.abono) : ""}</td>
                <td className="text-right">{formatCOP(f.saldo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 ml-auto w-64 space-y-1">
          <div className="flex justify-between"><span>Total fiado</span><span>{formatCOP(c.fiado)}</span></div>
          <div className="flex justify-between"><span>Total abonado</span><span>{formatCOP(c.abonado)}</span></div>
          <div className="flex justify-between border-t pt-1 text-lg font-black"><span>Saldo a pagar</span><span>{formatCOP(Math.max(c.saldo, 0))}</span></div>
        </div>
      </div>
    </div>
  );
}
