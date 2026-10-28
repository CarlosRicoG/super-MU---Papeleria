import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { NuevaCompra, type LineaCompra } from "./NuevaCompra";

/** Admite precarga desde Alertas: /compras/nueva?supplierId=3&p=12:24,15:10  (producto:cantidad) */
export const metadata = { title: "Nueva compra" };

export default async function NuevaCompraPage({ searchParams }: { searchParams: Promise<{ supplierId?: string; p?: string }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "compras.gestionar")) redirect(rutaInicio(user.role.nombre));

  const { supplierId, p } = await searchParams;
  const pares = (p ?? "")
    .split(",")
    .map((x) => x.split(":").map(Number))
    .filter(([id, cant]) => Number.isInteger(id) && id > 0 && Number.isInteger(cant) && cant > 0)
    .slice(0, 300);
  const productos = pares.length
    ? await db.product.findMany({ where: { id: { in: pares.map(([id]) => id) }, activo: true }, select: { id: true, nombre: true, stockActual: true, unidad: true, precioCompra: true } })
    : [];
  const porId = new Map(productos.map((x) => [x.id, x]));
  const lineas: LineaCompra[] = pares.flatMap(([id, cantidad]) => {
    const prod = porId.get(id);
    return prod ? [{ productId: id, nombre: prod.nombre, stockActual: prod.stockActual, unidad: prod.unidad, precioAnterior: prod.precioCompra, cantidad, precio: prod.precioCompra }] : [];
  });
  const sid = Number(supplierId);

  return <NuevaCompra proveedorInicial={Number.isInteger(sid) && sid > 0 ? sid : null} lineasIniciales={lineas} />;
}
