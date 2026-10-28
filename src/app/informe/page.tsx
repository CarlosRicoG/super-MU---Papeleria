import { redirect } from "next/navigation";
import { fechaCorta, resolverPeriodo } from "@/lib/fechas";
import { rutaInicio } from "@/lib/menu";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP, formatCorto } from "@/lib/money";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { informeEjecutivo } from "@/modules/reportes/informe";
import { AccionesInforme } from "./AccionesInforme";

export const metadata = { title: "Informe ejecutivo · Super MU" };

type Params = { p?: string; desde?: string; hasta?: string };

function Barras({ filas, color = "bg-violet-700", formato = formatCorto }: { filas: { etiqueta: string; valor: number; extra?: string }[]; color?: string; formato?: (n: number) => string }) {
  const max = Math.max(...filas.map((f) => f.valor), 1);
  return (
    <ul className="space-y-2">
      {filas.map((f) => (
        <li key={f.etiqueta} className="text-xs">
          <div className="flex justify-between gap-2">
            <span className="truncate">{f.etiqueta}</span>
            <span className="shrink-0 font-semibold tabular-nums">{formato(f.valor)}{f.extra ? <span className="ml-1 font-normal text-neutral-500">{f.extra}</span> : null}</span>
          </div>
          <div className="mt-0.5 h-1.5 rounded-full bg-neutral-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${(f.valor / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

function Bloque({ titulo, children, className = "" }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`break-inside-avoid rounded-xl border border-neutral-200 p-4 ${className}`}>
      <h2 className="mb-3 text-sm font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

const variacion = (v: number | null) => (v === null ? "sin comparación" : `${v >= 0 ? "▲" : "▼"} ${Math.abs(v)}% frente al período anterior`);

export default async function InformePage({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "reportes.ver")) redirect(rutaInicio(user.role.nombre));

  const ahora = new Date();
  const { rango } = resolverPeriodo(await searchParams, ahora);
  const periodo = rango ?? resolverPeriodo({ p: "mes" }, ahora).rango!;
  const inf = await informeEjecutivo(periodo, ahora);
  const r = inf.resumen;
  const margen = r.total > 0 ? Math.round((r.ganancia / r.total) * 100) : 0;
  const fecha = (iso: string) => fechaCorta(new Date(`${iso}T12:00:00`));
  const horaTxt = (h: number) => `${h}:00`;
  const maxDia = Math.max(...inf.ventasPorDia.map((d) => d.total), 1);

  return (
    <div className="min-h-screen bg-neutral-200 p-4 text-neutral-900 print:bg-white print:p-0">
      <AccionesInforme />
      <article className="mx-auto max-w-[210mm] space-y-4 bg-white p-8 shadow-lg print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-end justify-between border-b-4 border-violet-700 pb-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-violet-700">Super MU · Papelería</p>
            <h1 className="text-3xl font-black">Informe ejecutivo</h1>
            <p className="text-sm text-neutral-600">{fecha(periodo.desde)} – {fecha(periodo.hasta)} de {new Date(`${periodo.hasta}T12:00:00`).getFullYear()}</p>
          </div>
          <p className="text-right text-xs text-neutral-500">Generado el {ahora.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" })}<br />por {user.nombre}</p>
        </header>

        <section className="grid grid-cols-4 gap-3">
          {[
            ["Ventas", formatCOP(r.total), variacion(r.variacionPct)],
            ["Ganancia", formatCOP(r.ganancia), `Margen del ${margen}%`],
            ["Gastos", formatCOP(r.gastos), "Arriendo, nómina, servicios…"],
            ["Utilidad aprox.", formatCOP(r.utilidad), "Ganancia menos gastos"],
          ].map(([t, v, d]) => (
            <div key={t} className="rounded-xl bg-violet-50 p-3">
              <p className="text-[11px] uppercase tracking-wide text-neutral-500">{t}</p>
              <p className="text-xl font-black tabular-nums">{v}</p>
              <p className="text-[11px] text-neutral-500">{d}</p>
            </div>
          ))}
        </section>

        <p className="text-sm text-neutral-700">
          En el período se hicieron <b>{r.ventas.toLocaleString("es-CO")}</b> ventas con un ticket promedio de <b>{formatCOP(r.ticketPromedio)}</b>
          {r.anuladas > 0 ? <>; se anularon {r.anuladas}</> : null}. {inf.horaPico !== null ? <>La hora con más ventas fue las <b>{horaTxt(inf.horaPico)}</b>. </> : null}
          El período anterior de igual duración vendió {formatCOP(inf.anterior.total)}.
        </p>

        <Bloque titulo="Ventas por día">
          <div className="flex h-32 items-end gap-[2px] border-b border-neutral-300">
            {inf.ventasPorDia.map((d) => (
              <div key={d.fecha} className="flex-1 rounded-t bg-violet-600" style={{ height: `${Math.max(d.total === 0 ? 1 : 4, (d.total / maxDia) * 100)}%`, opacity: d.total === 0 ? 0.2 : 1 }} title={`${d.fecha}: ${formatCOP(d.total)}`} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-neutral-500"><span>{fecha(inf.ventasPorDia[0].fecha)}</span><span>Máx. {formatCOP(maxDia)}</span><span>{fecha(inf.ventasPorDia.at(-1)!.fecha)}</span></div>
        </Bloque>

        <div className="grid grid-cols-2 gap-4">
          <Bloque titulo="Ventas por categoría">
            {inf.categorias.length ? <Barras filas={inf.categorias.slice(0, 8).map((c) => ({ etiqueta: c.categoria, valor: c.total, extra: `${c.unidades} und` }))} /> : <p className="text-xs text-neutral-500">Sin ventas en el período.</p>}
          </Bloque>
          <Bloque titulo="Los más vendidos">
            {inf.topProductos.length ? <Barras color="bg-amber-400" filas={inf.topProductos.map((p) => ({ etiqueta: p.nombre, valor: p.ingresos, extra: `${p.unidades} und` }))} /> : <p className="text-xs text-neutral-500">Sin ventas en el período.</p>}
          </Bloque>
          <Bloque titulo="Cómo pagaron los clientes">
            {inf.metodosPago.length ? <Barras color="bg-emerald-500" filas={inf.metodosPago.map((m) => ({ etiqueta: ETIQUETA_METODO[m.metodo] ?? m.metodo, valor: m.total, extra: `${Math.round((m.total / (r.total || 1)) * 100)}%` }))} /> : <p className="text-xs text-neutral-500">Sin ventas en el período.</p>}
          </Bloque>
          <Bloque titulo="En qué se fue la plata (gastos)">
            {inf.gastosPorCategoria.length ? <Barras color="bg-rose-400" filas={inf.gastosPorCategoria.map((g) => ({ etiqueta: g.categoria, valor: g.total }))} /> : <p className="text-xs text-neutral-500">Sin gastos en el período.</p>}
          </Bloque>
          <Bloque titulo="Días de la semana">
            <Barras filas={inf.diasSemana.map((d) => ({ etiqueta: d.dia, valor: d.total, extra: `${d.ventas} ventas` }))} />
          </Bloque>
          <Bloque titulo="Horas con más ventas">
            {inf.horas.length ? <Barras color="bg-sky-500" filas={[...inf.horas].sort((a, b) => b.total - a.total).slice(0, 6).map((h) => ({ etiqueta: horaTxt(h.hora), valor: h.total, extra: `${h.ventas} ventas` }))} /> : <p className="text-xs text-neutral-500">Sin ventas en el período.</p>}
          </Bloque>
        </div>

        <Bloque titulo="Foto del inventario y deudas (hoy)">
          <dl className="grid grid-cols-4 gap-3 text-xs">
            {[
              ["Valor del inventario", formatCOP(inf.inventario.valorInventario)],
              ["Productos agotados", inf.inventario.agotados.toLocaleString("es-CO")],
              ["Con stock bajo", inf.inventario.bajos.toLocaleString("es-CO")],
              ["Deuda a proveedores", `${formatCOP(inf.deudaProveedores.total)} (${inf.deudaProveedores.compras})`],
            ].map(([t, v]) => (
              <div key={t}><dt className="text-neutral-500">{t}</dt><dd className="text-base font-bold tabular-nums">{v}</dd></div>
            ))}
          </dl>
        </Bloque>

        <footer className="border-t pt-2 text-center text-[10px] text-neutral-400">Super MU · cifras de ventas completadas (las anuladas no suman) · ganancia = venta − costo al momento de vender</footer>
      </article>
    </div>
  );
}
