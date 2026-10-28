import { notFound, redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { formatCOP } from "@/lib/money";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { ordenDeCompra, parsearCantidades } from "@/modules/compras/orden";
import { AccionesInforme } from "../informe/AccionesInforme";

export const metadata = { title: "Orden de compra · Super MU" };

export default async function OrdenCompraPage({ searchParams }: { searchParams: Promise<{ supplierId?: string; p?: string }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "compras.gestionar")) redirect(rutaInicio(user.role.nombre));

  const { supplierId, p } = await searchParams;
  const id = Number(supplierId);
  if (!Number.isInteger(id) || id <= 0 || id > 2_000_000_000) notFound();
  const orden = await ordenDeCompra(id, parsearCantidades(p)).catch(() => null);
  if (!orden) notFound();
  const pv = orden.proveedor;
  const fecha = new Date(`${orden.fecha}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="min-h-screen bg-neutral-200 p-4 text-neutral-900 print:bg-white print:p-0">
      <AccionesInforme />
      <article className="mx-auto max-w-[210mm] space-y-6 bg-white p-10 shadow-lg print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b-4 border-violet-700 pb-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-violet-700">Super MU · Papelería</p>
            <h1 className="text-3xl font-black">Orden de compra</h1>
          </div>
          <div className="text-right text-sm">
            <p className="text-lg font-bold">{orden.numero}</p>
            <p className="text-neutral-600">{fecha}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Proveedor</p>
            <p className="text-base font-bold">{pv.nombre}</p>
            {pv.empresa && <p>{pv.empresa}</p>}
            {pv.nit && <p>NIT {pv.nit}</p>}
            {pv.direccion && <p>{pv.direccion}</p>}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Contacto</p>
            {pv.contacto && <p className="font-semibold">{pv.contacto}</p>}
            {(pv.whatsapp ?? pv.telefono) && <p>{pv.whatsapp ?? pv.telefono}</p>}
            {pv.correo && <p>{pv.correo}</p>}
            {!pv.contacto && !pv.telefono && !pv.whatsapp && !pv.correo && <p className="text-neutral-400">Sin datos de contacto</p>}
          </div>
        </section>

        {orden.lineas.length === 0 ? (
          <p className="rounded-xl bg-emerald-50 p-6 text-center text-sm text-emerald-800">Por ahora no hay nada que reponer de este proveedor. ¡Todo está en existencia!</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-neutral-800 text-left text-xs uppercase tracking-wide text-neutral-500">
                <th className="py-2">Producto</th>
                <th className="py-2 text-right">Hay</th>
                <th className="py-2 text-right">Pedir</th>
                <th className="py-2 text-right">Costo</th>
                <th className="py-2 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {orden.lineas.map((l) => (
                <tr key={l.productId} className="break-inside-avoid border-b border-neutral-200">
                  <td className="py-2"><span className="font-medium">{l.nombre}</span>{l.sku && <span className="ml-2 text-xs text-neutral-400">{l.sku}</span>}</td>
                  <td className="py-2 text-right tabular-nums text-neutral-500">{l.stockActual}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{l.cantidad} {l.unidad}</td>
                  <td className="py-2 text-right tabular-nums">{formatCOP(l.costoUnitario)}</td>
                  <td className="py-2 text-right tabular-nums">{formatCOP(l.subtotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className="pt-3 text-right text-xs uppercase tracking-wide text-neutral-500">Total estimado ({orden.lineas.length} productos)</td>
                <td className="pt-3 text-right text-lg font-black tabular-nums">{formatCOP(orden.total)}</td>
              </tr>
            </tfoot>
          </table>
        )}

        <section className="grid grid-cols-2 gap-10 pt-16 text-xs text-neutral-500">
          <div className="border-t border-neutral-400 pt-1">Solicitado por — {user.nombre}</div>
          <div className="border-t border-neutral-400 pt-1">Recibido por (proveedor)</div>
        </section>
        <footer className="text-center text-[10px] text-neutral-400">Cantidades sugeridas según el stock mínimo de cada producto · precios de la última compra, sujetos a confirmación del proveedor</footer>
      </article>
    </div>
  );
}
