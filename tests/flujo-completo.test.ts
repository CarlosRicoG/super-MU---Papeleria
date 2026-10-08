import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as cerrar } from "@/app/api/cash/close/route";
import { GET as caja } from "@/app/api/cash/current/route";
import { POST as movimiento } from "@/app/api/cash/movement/route";
import { POST as abrir } from "@/app/api/cash/open/route";
import { POST as crearGasto } from "@/app/api/expenses/route";
import { POST as comprar } from "@/app/api/purchases/route";
import { POST as abonar } from "@/app/api/purchases/[id]/pay/route";
import { POST as crearProducto } from "@/app/api/products/route";
import { GET as reporte } from "@/app/api/reports/[tipo]/route";
import { POST as devolver } from "@/app/api/sales/[id]/returns/route";
import { POST as anular } from "@/app/api/sales/[id]/void/route";
import { POST as vender } from "@/app/api/sales/route";
import { POST as crearProveedor } from "@/app/api/suppliers/route";
import { resumenDashboard } from "@/modules/dashboard/service";
import { obtenerProveedor } from "@/modules/proveedores/service";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

/** Un día completo de la papelería, usando solo la API pública y comprobando que todo cuadra. */
describe("un día completo de operación", () => {
  let cookie = "";
  const post = async (fn: (r: never, c: never) => Promise<Response>, url: string, body: object, c?: object) => {
    const res = await fn(peticion(url, { method: "POST", cookie, body }) as never, c as never);
    return { status: res.status, data: await res.json() };
  };
  const ids: Record<string, number> = {};

  beforeAll(async () => {
    await resetDb();
    cookie = await cookieDe(await crearUsuario("ADMIN"));
  });

  it("1. se crea el proveedor y los productos", async () => {
    ids.prov = (await post(crearProveedor, "/api/suppliers", { nombre: "Papelera Central", whatsapp: "3001112233" })).data.supplier.id;
    const cat = (await db.category.findFirstOrThrow()).id;
    ids.cuaderno = (await post(crearProducto, "/api/products", { nombre: "Cuaderno 100h", categoryId: cat, precioCompra: 3000, precioVenta: 4500, stockMinimo: 5, supplierId: ids.prov })).data.product.id;
    ids.lapiz = (await post(crearProducto, "/api/products", { nombre: "Lápiz HB", categoryId: cat, precioCompra: 400, precioVenta: 900, stockMinimo: 10, supplierId: ids.prov })).data.product.id;
    expect(ids.cuaderno).toBeGreaterThan(0);
  });

  it("2. una compra sube el stock y crea deuda con el proveedor; se abona parte", async () => {
    const compra = await post(comprar, "/api/purchases", {
      supplierId: ids.prov, nroFactura: "F-1",
      items: [{ productId: ids.cuaderno, cantidad: 40, precioUnitario: 3000 }, { productId: ids.lapiz, cantidad: 100, precioUnitario: 400 }],
    });
    expect(compra.status).toBe(201);
    ids.compra = compra.data.purchase.id;
    expect(compra.data.purchase.total).toBe(40 * 3000 + 100 * 400); // 160.000
    expect((await obtenerProveedor(ids.prov)).saldoPendiente).toBe(160_000);

    const abono = await post(abonar, `/api/purchases/${ids.compra}/pay`, { valor: 100_000, metodo: "TRANSFERENCIA" }, ctx(ids.compra));
    expect(abono.status).toBe(201);
    expect((await obtenerProveedor(ids.prov)).saldoPendiente).toBe(60_000);
  });

  it("3. no se puede vender sin abrir la caja", async () => {
    const r = await post(vender, "/api/sales", { items: [{ productId: ids.lapiz, cantidad: 1 }], pagos: [{ metodo: "EFECTIVO", valor: 900 }] });
    expect(r.status).toBe(409);
  });

  it("4. se abre la caja y se hacen ventas en efectivo, Nequi y pago dividido, con descuento", async () => {
    expect((await post(abrir, "/api/cash/open", { montoInicial: 100_000 })).status).toBe(201);
    const v1 = await post(vender, "/api/sales", { items: [{ productId: ids.cuaderno, cantidad: 2 }, { productId: ids.lapiz, cantidad: 5 }], pagos: [{ metodo: "EFECTIVO", valor: 13_500 }] });
    const v2 = await post(vender, "/api/sales", { items: [{ productId: ids.cuaderno, cantidad: 4 }], pagos: [{ metodo: "NEQUI", valor: 18_000 }] });
    const v3 = await post(vender, "/api/sales", { items: [{ productId: ids.cuaderno, cantidad: 3 }, { productId: ids.lapiz, cantidad: 10 }], descuento: 1_500, pagos: [{ metodo: "EFECTIVO", valor: 10_000 }, { metodo: "TARJETA", valor: 11_000 }] });
    const v4 = await post(vender, "/api/sales", { items: [{ productId: ids.lapiz, cantidad: 4 }], pagos: [{ metodo: "EFECTIVO", valor: 3_600 }] });
    for (const v of [v1, v2, v3, v4]) expect(v.status).toBe(201);
    ids.v1 = v1.data.sale.id; ids.v3 = v3.data.sale.id; ids.v4 = v4.data.sale.id;
    ids.v1item = v1.data.sale.items[0].id;
    expect(v3.data.sale).toMatchObject({ subtotal: 3 * 4500 + 10 * 900, total: 21_000 });
  });

  it("5. se devuelve parte de una venta en efectivo, se anula otra, y se hacen movimientos y gastos de caja", async () => {
    // devolución de 1 cuaderno de la venta 1 (efectivo): vuelve el stock y sale el dinero de la caja
    expect((await post(devolver, `/api/sales/${ids.v1}/returns`, { items: [{ saleItemId: ids.v1item, cantidad: 1 }], motivo: "Hoja rota", reintegraStock: true }, ctx(ids.v1))).status).toBe(201);
    // anulación de la venta 4 (la caja sigue abierta)
    expect((await post(anular, `/api/sales/${ids.v4}/void`, { motivo: "Cliente se arrepintió" }, ctx(ids.v4))).status).toBe(200);
    expect((await post(movimiento, "/api/cash/movement", { tipo: "INGRESO", valor: 20_000, concepto: "Fotocopias" })).status).toBe(201);
    expect((await post(crearGasto, "/api/expenses", { categoria: "Domicilios", concepto: "Domicilio a cliente", valor: 6_000, metodoPago: "EFECTIVO" })).status).toBe(201);
    expect((await post(movimiento, "/api/cash/movement", { tipo: "RETIRO", valor: 30_000, concepto: "Consignación al banco" })).status).toBe(201);
    // gasto por transferencia: no toca la caja
    expect((await post(crearGasto, "/api/expenses", { categoria: "Servicios", concepto: "Internet", valor: 120_000, metodoPago: "TRANSFERENCIA" })).status).toBe(201);
  });

  it("6. el stock es exactamente lo comprado menos lo vendido más lo devuelto, y suma de movimientos", async () => {
    const cuaderno = await db.product.findUniqueOrThrow({ where: { id: ids.cuaderno } });
    const lapiz = await db.product.findUniqueOrThrow({ where: { id: ids.lapiz } });
    expect(cuaderno.stockActual).toBe(40 - (2 + 4 + 3) + 1); // 32
    expect(lapiz.stockActual).toBe(100 - (5 + 10)); // 85 (la venta de 4 se anuló)
    for (const p of [cuaderno, lapiz]) {
      const movs = await db.inventoryMovement.findMany({ where: { productId: p.id } });
      expect(p.stockActual).toBe(movs.reduce((s, m) => s + (m.tipo === "ENTRADA" ? m.cantidad : -m.cantidad), 0));
    }
  });

  it("7. la caja en vivo cuadra con las cuentas hechas a mano", async () => {
    const { resumen } = await (await caja(peticion("/api/cash/current", { cookie }))).json();
    // efectivo de ventas: v1 13.500 + v3 10.000 (v4 anulada no cuenta) = 23.500
    expect(resumen.efectivoVentas).toBe(23_500);
    expect(resumen.ingresos).toBe(20_000);
    expect(resumen.egresos).toBe(6_000 + 4_500); // domicilio + devolución de un cuaderno
    expect(resumen.retiros).toBe(30_000);
    expect(resumen.efectivoEsperado).toBe(100_000 + 23_500 + 20_000 - 10_500 - 30_000);
  });

  it("8. se cierra la caja con un faltante de $500 y queda registrado", async () => {
    const esperado = 100_000 + 23_500 + 20_000 - 10_500 - 30_000; // 103.000
    const r = await post(cerrar, "/api/cash/close", { efectivoContado: esperado - 500 });
    expect(r.status).toBe(200);
    expect(r.data.session).toMatchObject({ estado: "CERRADA", efectivoEsperado: esperado, diferencia: -500 });
  });

  it("9. los reportes y el dashboard coinciden con lo que pasó", async () => {
    const hoy = new Date();
    const dia = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    const pedir = async (tipo: string, qs = "") =>
      (await (await reporte(peticion(`/api/reports/${tipo}?desde=${dia}&hasta=${dia}${qs}`, { cookie }), { params: Promise.resolve({ tipo }) } as never)).json());

    // ventas completadas: v1 (13.500) + v2 (18.000) + v3 (21.000); la anulada no suma
    const ventas = await pedir("ventas");
    expect(ventas.totales).toMatchObject({ ventas: 3, total: 13_500 + 18_000 + 21_000 });
    expect((await pedir("ventas", "&agrupar=metodo")).totales.total).toBe(52_500);

    // ganancia = total - costo: costo v1 = 2*3000+5*400, v2 = 4*3000, v3 = 3*3000+10*400
    const costo = 2 * 3000 + 5 * 400 + 4 * 3000 + 3 * 3000 + 10 * 400;
    const renta = await pedir("rentabilidad");
    expect(renta.totales).toMatchObject({ ventas: 52_500, costo, ganancia: 52_500 - costo, gastos: 6_000 + 120_000 });
    expect(renta.totales.utilidad).toBe(52_500 - costo - 126_000);

    expect((await pedir("gastos")).totales.total).toBe(126_000);
    expect((await pedir("compras")).totales).toMatchObject({ compras: 1, total: 160_000, pagado: 100_000, saldo: 60_000 });

    const d = await resumenDashboard(new Date());
    expect(d.hoy).toMatchObject({ ventas: 3, total: 52_500 });
    expect(d.deudaProveedores).toEqual({ total: 60_000, compras: 1 });
    expect(d.gastosMes).toBe(126_000);
  });

  it("10. el historial de auditoría cuenta toda la historia", async () => {
    const acciones = (await db.auditLog.findMany({ select: { accion: true } })).map((a) => a.accion);
    for (const esperada of ["PROVEEDOR_CREADO", "PRODUCTO_CREADO", "COMPRA_CONFIRMADA", "COMPRA_ABONO", "CAJA_ABIERTA", "VENTA_CREADA", "DEVOLUCION_REGISTRADA", "VENTA_ANULADA", "GASTO_CREADO", "CAJA_CERRADA"]) {
      expect(acciones, esperada).toContain(esperada);
    }
    expect(acciones.filter((a) => a === "VENTA_CREADA")).toHaveLength(4);
  });
});
