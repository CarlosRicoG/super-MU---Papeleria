import { redirect } from "next/navigation";
import { Boxes, ShoppingCart, Truck, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";

const PROXIMOS = [
  { Icon: ShoppingCart, titulo: "Ventas", texto: "Cobra rápido con escáner y ticket." },
  { Icon: Boxes, titulo: "Inventario", texto: "Stock siempre cuadrado con cada movimiento." },
  { Icon: Truck, titulo: "Compras", texto: "Entradas de mercancía y deudas a proveedores." },
  { Icon: Wallet, titulo: "Caja", texto: "Apertura, gastos y cierre que cuadra." },
];

export default async function DashboardPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "dashboard.ver")) redirect(rutaInicio(user.role.nombre));

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#7c3aed] p-8 text-white shadow-lg">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-accent/30 blur-2xl" />
        <h1 className="relative text-3xl font-bold">¡Hola, {user.nombre.split(" ")[0]}! 👋</h1>
        <p className="relative mt-2 max-w-xl text-white/85">
          Super MU ya está en marcha. Aquí verás tus ventas, ganancias y alertas en cuanto activemos cada módulo.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold">Lo que viene</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {PROXIMOS.map(({ Icon, titulo, texto }) => (
            <Card key={titulo} className="rounded-2xl">
              <CardContent className="flex flex-col gap-3 p-5">
                <div className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" />
                </div>
                <h3 className="font-bold">{titulo}</h3>
                <p className="text-sm text-muted-foreground">{texto}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
