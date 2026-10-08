import Link from "next/link";
import { redirect } from "next/navigation";
import { Banknote, Boxes, PiggyBank, Receipt, TrendingUp, Truck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCOP } from "@/lib/money";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { resumenDashboard } from "@/modules/dashboard/service";
import { GraficaVentas, Kpi, MetodosPago, TarjetaAlerta, TopProductos } from "./componentes";

export default async function DashboardPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "dashboard.ver")) redirect(rutaInicio(user.role.nombre));

  const ahora = new Date();
  const d = await resumenDashboard(ahora);
  const fecha = ahora.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });
  const utilidad = d.mes.ganancia - d.gastosMes;
  const margen = d.mes.total > 0 ? Math.round((d.mes.ganancia / d.mes.total) * 100) : 0;
  const mesNombre = ahora.toLocaleDateString("es-CO", { month: "long" });

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-[#7c3aed] p-6 text-white shadow-lg sm:p-8">
        <div className="absolute -right-10 -top-10 size-52 rounded-full bg-accent/30 blur-3xl" />
        <div className="absolute -bottom-16 left-1/3 size-40 rounded-full bg-white/10 blur-2xl" />
        <p className="relative text-sm capitalize text-white/75">{fecha}</p>
        <h1 className="relative mt-1 text-3xl font-bold">¡Hola, {user.nombre.split(" ")[0]}! 👋</h1>
        <div className="relative mt-5 flex flex-wrap gap-x-10 gap-y-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Vendido hoy</p>
            <p className="font-display text-3xl font-bold text-accent">{formatCOP(d.hoy.total)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Ventas hoy</p>
            <p className="font-display text-3xl font-bold">{d.hoy.ventas}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Ganancia hoy</p>
            <p className="font-display text-3xl font-bold">{formatCOP(d.hoy.ganancia)}</p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Kpi titulo={`Ventas de ${mesNombre}`} valor={formatCOP(d.mes.total)} detalle={`${d.mes.ventas.toLocaleString("es-CO")} ventas · ticket ${formatCOP(d.mes.ticketPromedio)}`} Icon={TrendingUp} tono="bg-secondary text-primary" variacion={d.mes.variacionPct} />
        <Kpi titulo="Ganancia del mes" valor={formatCOP(d.mes.ganancia)} detalle={`Margen del ${margen}% sobre lo vendido`} Icon={PiggyBank} tono="bg-mint/25 text-success" />
        <Kpi titulo="Gastos del mes" valor={formatCOP(d.gastosMes)} detalle="Arriendo, servicios, nómina y otros" Icon={Receipt} tono="bg-coral/20 text-destructive" />
        <Kpi titulo="Utilidad aproximada" valor={formatCOP(utilidad)} detalle="Ganancia menos gastos del mes" Icon={Banknote} tono={utilidad >= 0 ? "bg-accent/35 text-amber-900" : "bg-coral/20 text-destructive"} />
        <Kpi titulo="Valor del inventario" valor={formatCOP(d.inventario.valorInventario)} detalle={`${d.inventario.total.toLocaleString("es-CO")} productos activos`} Icon={Boxes} tono="bg-secondary text-primary" />
        <Kpi titulo="Deuda a proveedores" valor={formatCOP(d.deudaProveedores.total)} detalle={`${d.deudaProveedores.compras} ${d.deudaProveedores.compras === 1 ? "compra pendiente" : "compras pendientes"} de pago`} Icon={Truck} tono="bg-accent/35 text-amber-900" />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <TarjetaAlerta
          titulo="Agotados"
          cantidad={d.inventario.agotados}
          tono="bg-coral/25 text-destructive"
          href="/inventario/productos?stock=AGOTADO"
          vacio="¡Nada agotado! Todo en existencia."
          filas={d.alertas.agotados.map((p) => ({ id: p.id, nombre: p.nombre, detalle: `mín. ${p.stockMinimo}` }))}
        />
        <TarjetaAlerta
          titulo="Stock bajo"
          cantidad={d.inventario.bajos}
          tono="bg-accent/40 text-amber-900"
          href="/inventario/productos?stock=BAJO"
          vacio="Ningún producto por debajo de su mínimo."
          filas={d.alertas.bajos.map((p) => ({ id: p.id, nombre: p.nombre, detalle: `${p.stockActual} de ${p.stockMinimo} ${p.unidad}` }))}
        />
        <Card className="rounded-2xl bg-gradient-to-br from-secondary to-card">
          <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
            <div>
              <h3 className="font-bold">¿Qué reponer primero?</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Tienes <b className="text-foreground">{(d.inventario.agotados + d.inventario.bajos).toLocaleString("es-CO")}</b> productos que
                necesitan compra. Empieza por los agotados que más se mueven.
              </p>
            </div>
            <Link href="/inventario/productos?stock=AGOTADO&orden=stock&dir=asc" className="inline-flex w-fit items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90">
              Ver lista de reposición
            </Link>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card className="rounded-2xl xl:col-span-2">
          <CardContent className="p-5">
            <div className="mb-5 flex items-baseline justify-between">
              <h3 className="text-lg font-bold">Ventas de los últimos 30 días</h3>
              <span className="text-sm text-muted-foreground">
                Total {formatCOP(d.ventasPorDia.reduce((s, x) => s + x.total, 0))}
              </span>
            </div>
            <GraficaVentas serie={d.ventasPorDia} />
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="p-5">
            <h3 className="mb-5 text-lg font-bold">Cómo te pagan</h3>
            <MetodosPago metodos={d.metodosPago} />
          </CardContent>
        </Card>
      </section>

      <Card className="rounded-2xl">
        <CardContent className="p-5">
          <h3 className="mb-5 text-lg font-bold">Los más vendidos de {mesNombre}</h3>
          <TopProductos productos={d.topProductos} />
        </CardContent>
      </Card>
    </div>
  );
}
