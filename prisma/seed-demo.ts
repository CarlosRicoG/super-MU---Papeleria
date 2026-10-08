import { PrismaClient } from "@prisma/client";
import { generarDemo } from "./demo-data";

// Uso: npm run db:demo [-- --productos 2000 --dias 150 --ventas-dia 45 --proveedores 25]
// Reemplaza los datos de NEGOCIO (productos, ventas, compras, caja...) de la base de desarrollo.
// No toca usuarios, roles ni categorías base.
const arg = (nombre: string, defecto: number) => {
  const i = process.argv.indexOf(`--${nombre}`);
  const n = i >= 0 ? Number(process.argv[i + 1]) : defecto;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : defecto;
};

const db = new PrismaClient();

async function main() {
  const admin = await db.user.findFirst({ where: { role: { nombre: "ADMIN" }, activo: true }, orderBy: { id: "asc" } });
  if (!admin) throw new Error("No hay un administrador. Ejecuta primero: npm run db:seed");

  const inicio = Date.now();
  const e = await generarDemo(db, {
    adminId: admin.id,
    productos: arg("productos", 2000),
    dias: arg("dias", 150),
    ventasPorDia: arg("ventas-dia", 45),
    proveedores: arg("proveedores", 25),
  });
  const f = (n: number) => n.toLocaleString("es-CO");
  console.log(`Datos de demostración listos en ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
  console.log(`  ${f(e.productos)} productos en ${e.categorias} categorías · ${e.proveedores} proveedores`);
  console.log(`  ${f(e.ventas)} ventas (${f(e.itemsVenta)} líneas) · ${e.anuladas} anuladas · ${e.devoluciones} devoluciones`);
  console.log(`  ${f(e.compras)} compras · ${f(e.movimientos)} movimientos de inventario · ${e.sesionesCaja} cajas · ${e.gastos} gastos`);
  console.log(`  Alertas: ${e.agotados} agotados · ${e.stockBajo} con stock bajo`);
  console.log(`  Periodo: ${e.desde.toLocaleDateString("es-CO")} → ${e.hasta.toLocaleDateString("es-CO")}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
