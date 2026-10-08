import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as actual } from "@/app/api/cash/current/route";
import { POST as cerrar } from "@/app/api/cash/close/route";
import { POST as movimiento } from "@/app/api/cash/movement/route";
import { POST as abrir } from "@/app/api/cash/open/route";
import { GET as listarSesiones } from "@/app/api/cash/sessions/route";
import { GET as detalleSesion } from "@/app/api/cash/sessions/[id]/route";
import { DELETE as eliminarGasto } from "@/app/api/expenses/[id]/route";
import { GET as listarGastos, POST as crearGasto } from "@/app/api/expenses/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function contexto() {
  const admin = await crearUsuario("ADMIN");
  const cookie = await cookieDe(admin);
  const post = (fn: typeof abrir, url: string, body: object) => fn(peticion(url, { method: "POST", cookie, body }));
  const abrirCaja = (montoInicial = 100_000) => post(abrir, "/api/cash/open", { montoInicial });
  const mov = (body: object) => post(movimiento, "/api/cash/movement", body);
  const cerrarCaja = (efectivoContado: number) => post(cerrar, "/api/cash/close", { efectivoContado });
  const gasto = (body: object) => post(crearGasto, "/api/expenses", { categoria: "Servicios", concepto: "Recibo de la luz", valor: 10_000, metodoPago: "EFECTIVO", ...body });
  const venta = async (sessionId: number | null, pagos: [string, number][], estado = "COMPLETADA") => {
    const total = pagos.reduce((s, [, v]) => s + v, 0);
    const nro = (await db.sale.count()) + 1;
    return db.sale.create({
      data: { nro, userId: admin.id, subtotal: total, total, ganancia: 0, estado, cashSessionId: sessionId, pagos: { create: pagos.map(([metodo, valor]) => ({ metodo, valor })) } },
    });
  };
  const actualJson = async () => (await (await actual(peticion("/api/cash/current", { cookie }))).json());
  return { admin, cookie, abrirCaja, mov, cerrarCaja, gasto, venta, actualJson };
}

describe("abrir caja", () => {
  beforeEach(resetDb);

  it("abre con el monto inicial; no deja abrir una segunda; valida el monto", async () => {
    const { abrirCaja, actualJson, cookie } = await contexto();
    expect((await actualJson()).session).toBeNull();
    const res = await abrirCaja(150_000);
    expect(res.status).toBe(201);
    const { session } = await res.json();
    expect(session).toMatchObject({ montoInicial: 150_000, estado: "ABIERTA", cerradaEn: null });
    expect((await abrirCaja()).status).toBe(409);
    expect((await abrir(peticion("/api/cash/open", { method: "POST", cookie, body: { montoInicial: -1 } }))).status).toBe(400);
    expect((await abrir(peticion("/api/cash/open", { method: "POST", cookie, body: { montoInicial: 10.5 } }))).status).toBe(400);
    expect((await actualJson()).session.id).toBe(session.id);
    expect(await db.auditLog.count({ where: { accion: "CAJA_ABIERTA", entidadId: session.id } })).toBe(1);
  });

  it("permite abrir con monto cero", async () => {
    const { abrirCaja } = await contexto();
    expect((await abrirCaja(0)).status).toBe(201);
  });
});

describe("caja en vivo y movimientos", () => {
  beforeEach(resetDb);

  it("el efectivo esperado suma ventas en efectivo e ingresos y resta egresos y retiros", async () => {
    const { abrirCaja, venta, mov, actualJson } = await contexto();
    const { session } = await (await abrirCaja(100_000)).json();
    await venta(session.id, [["EFECTIVO", 50_000]]);
    await venta(session.id, [["EFECTIVO", 20_000], ["NEQUI", 30_000]]); // pago dividido
    await venta(session.id, [["TARJETA", 80_000]]);
    await venta(session.id, [["EFECTIVO", 999_000]], "ANULADA"); // las anuladas no cuentan
    expect((await mov({ tipo: "INGRESO", valor: 15_000, concepto: "Fotocopias" })).status).toBe(201);
    expect((await mov({ tipo: "EGRESO", valor: 8_000, concepto: "Domicilio" })).status).toBe(201);
    expect((await mov({ tipo: "RETIRO", valor: 40_000, concepto: "Consignación al banco" })).status).toBe(201);

    const { resumen } = await actualJson();
    expect(resumen).toMatchObject({ efectivoVentas: 70_000, ingresos: 15_000, egresos: 8_000, retiros: 40_000, ventas: 3 });
    expect(resumen.efectivoEsperado).toBe(100_000 + 70_000 + 15_000 - 8_000 - 40_000);
    expect(resumen.ventasPorMetodo).toEqual([
      { metodo: "TARJETA", total: 80_000 }, { metodo: "EFECTIVO", total: 70_000 }, { metodo: "NEQUI", total: 30_000 },
    ]);
  });

  it("valida el movimiento y exige caja abierta", async () => {
    const { abrirCaja, mov } = await contexto();
    expect((await mov({ tipo: "INGRESO", valor: 1000, concepto: "Sin caja" })).status).toBe(409);
    await abrirCaja(50_000);
    expect((await mov({ tipo: "OTRO", valor: 1000, concepto: "Tipo raro" })).status).toBe(400);
    expect((await mov({ tipo: "INGRESO", valor: 0, concepto: "Valor cero" })).status).toBe(400);
    expect((await mov({ tipo: "INGRESO", valor: 1000, concepto: "ab" })).status).toBe(400);
  });

  it("no deja sacar más efectivo del que hay en caja (409)", async () => {
    const { abrirCaja, mov, actualJson } = await contexto();
    await abrirCaja(50_000);
    expect((await mov({ tipo: "RETIRO", valor: 50_001, concepto: "Más de lo que hay" })).status).toBe(409);
    expect((await mov({ tipo: "EGRESO", valor: 50_000, concepto: "Justo lo que hay" })).status).toBe(201);
    expect((await actualJson()).resumen.efectivoEsperado).toBe(0);
  });
});

describe("cerrar caja", () => {
  beforeEach(resetDb);

  it("calcula esperado y diferencia, cierra la sesión y deja auditoría", async () => {
    const { abrirCaja, venta, mov, cerrarCaja, actualJson } = await contexto();
    const { session } = await (await abrirCaja(100_000)).json();
    await venta(session.id, [["EFECTIVO", 60_000]]);
    await venta(session.id, [["NEQUI", 25_000]]);
    await mov({ tipo: "EGRESO", valor: 10_000, concepto: "Domicilio" });

    const res = await cerrarCaja(148_000); // esperado 150.000
    expect(res.status).toBe(200);
    const { session: cerrada } = await res.json();
    expect(cerrada).toMatchObject({ estado: "CERRADA", efectivoEsperado: 150_000, efectivoContado: 148_000, diferencia: -2_000 });
    expect(cerrada.cerradaEn).not.toBeNull();
    expect((await actualJson()).session).toBeNull();
    expect((await cerrarCaja(1)).status).toBe(409); // ya no hay caja abierta
    expect(await db.auditLog.count({ where: { accion: "CAJA_CERRADA", entidadId: session.id } })).toBe(1);
  });

  it("cuadre exacto da diferencia cero y sobrante da positiva; rechaza conteos inválidos", async () => {
    const { abrirCaja, cerrarCaja, cookie } = await contexto();
    await abrirCaja(80_000);
    expect((await cerrar(peticion("/api/cash/close", { method: "POST", cookie, body: { efectivoContado: -5 } }))).status).toBe(400);
    expect((await cerrar(peticion("/api/cash/close", { method: "POST", cookie, body: { efectivoContado: 5.5 } }))).status).toBe(400);
    expect((await cerrar(peticion("/api/cash/close", { method: "POST", cookie, body: {} }))).status).toBe(400);
    expect((await (await cerrarCaja(83_000)).json()).session.diferencia).toBe(3_000);
    await abrirCaja(80_000);
    expect((await (await cerrarCaja(80_000)).json()).session.diferencia).toBe(0);
  });

  it("después de cerrar se puede abrir otra caja", async () => {
    const { abrirCaja, cerrarCaja } = await contexto();
    await abrirCaja(10_000);
    await cerrarCaja(10_000);
    expect((await abrirCaja(20_000)).status).toBe(201);
  });
});

describe("historial de cierres", () => {
  beforeEach(resetDb);

  it("lista y filtra sesiones, y el detalle trae resumen y movimientos", async () => {
    const { admin, cookie, abrirCaja, mov, venta, cerrarCaja } = await contexto();
    const { session } = await (await abrirCaja(100_000)).json();
    await venta(session.id, [["EFECTIVO", 30_000]]);
    await mov({ tipo: "INGRESO", valor: 5_000, concepto: "Fotocopias" });
    await cerrarCaja(135_000);
    await db.cashSession.update({ where: { id: session.id }, data: { abiertaEn: new Date(2026, 5, 10, 8, 0) } });
    await abrirCaja(50_000);

    const lista = async (qs = "") => (await (await listarSesiones(peticion(`/api/cash/sessions${qs}`, { cookie }))).json());
    expect((await lista()).total).toBe(2);
    expect((await lista("?estado=CERRADA")).total).toBe(1);
    expect((await lista("?desde=2026-06-01&hasta=2026-06-30")).items[0].id).toBe(session.id);
    expect((await lista()).items[0].estado).toBe("ABIERTA"); // la más reciente primero

    const d = await (await detalleSesion(peticion(`/api/cash/sessions/${session.id}`, { cookie }), ctx(session.id))).json();
    expect(d.session).toMatchObject({ estado: "CERRADA", user: { id: admin.id } });
    expect(d.resumen).toMatchObject({ efectivoVentas: 30_000, ingresos: 5_000, efectivoEsperado: 135_000 });
    expect(d.session.entries).toHaveLength(1);
    expect((await detalleSesion(peticion("/api/cash/sessions/99999", { cookie }), ctx(99999))).status).toBe(404);
  });

  it("401 sin sesión y 403 sin permisos", async () => {
    await contexto();
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await actual(peticion("/api/cash/current"))).status).toBe(401);
    expect((await actual(peticion("/api/cash/current", { cookie: limitado }))).status).toBe(403);
    expect((await abrir(peticion("/api/cash/open", { method: "POST", cookie: limitado, body: { montoInicial: 0 } }))).status).toBe(403);
  });
});

describe("gastos", () => {
  beforeEach(resetDb);

  it("un gasto en efectivo sale de la caja abierta; sin caja abierta se rechaza (409)", async () => {
    const { gasto, abrirCaja, actualJson } = await contexto();
    expect((await gasto({})).status).toBe(409);
    await abrirCaja(100_000);
    const res = await gasto({ valor: 12_000, concepto: "Recibo de la luz" });
    expect(res.status).toBe(201);
    const { expense } = await res.json();
    expect(expense).toMatchObject({ esGasto: true, tipo: "EGRESO", valor: 12_000, categoria: "Servicios", metodoPago: "EFECTIVO" });
    expect(expense.sessionId).not.toBeNull();
    expect((await actualJson()).resumen.efectivoEsperado).toBe(88_000);
  });

  it("un gasto por transferencia no necesita caja ni la afecta", async () => {
    const { gasto, abrirCaja, actualJson } = await contexto();
    const res = await gasto({ metodoPago: "TRANSFERENCIA", categoria: "Arriendo", concepto: "Arriendo de octubre", valor: 1_800_000 });
    expect(res.status).toBe(201);
    expect((await res.json()).expense.sessionId).toBeNull();
    await abrirCaja(100_000);
    expect((await actualJson()).resumen.efectivoEsperado).toBe(100_000);
  });

  it("valida categoría, valor, concepto, método y fecha futura; y no deja gastar más efectivo del que hay", async () => {
    const { gasto, abrirCaja } = await contexto();
    await abrirCaja(5_000);
    expect((await gasto({ categoria: "Inventada" })).status).toBe(400);
    expect((await gasto({ valor: 0 })).status).toBe(400);
    expect((await gasto({ valor: -5 })).status).toBe(400);
    expect((await gasto({ concepto: "x" })).status).toBe(400);
    expect((await gasto({ metodoPago: "TRUEQUE" })).status).toBe(400);
    expect((await gasto({ metodoPago: "TRANSFERENCIA", fecha: "2999-01-01" })).status).toBe(400);
    expect((await gasto({ valor: 5_001 })).status).toBe(409);
    expect(await db.cashEntry.count({ where: { esGasto: true } })).toBe(0);
  });

  it("lista con filtros, paginación y resumen por categoría sobre todo el filtro", async () => {
    const { cookie, gasto, abrirCaja } = await contexto();
    await abrirCaja(1_000_000);
    await gasto({ categoria: "Servicios", concepto: "Luz", valor: 10_000 });
    await gasto({ categoria: "Servicios", concepto: "Agua", valor: 20_000 });
    await gasto({ categoria: "Transporte", concepto: "Flete de mercancía", valor: 5_000 });
    await gasto({ categoria: "Arriendo", concepto: "Arriendo", valor: 700_000, metodoPago: "TRANSFERENCIA", fecha: "2026-01-05" });

    const lista = async (qs = "") => (await (await listarGastos(peticion(`/api/expenses${qs}`, { cookie }))).json());
    const todos = await lista();
    expect(todos).toMatchObject({ total: 4, totalValor: 735_000 });
    expect(todos.porCategoria[0]).toEqual({ categoria: "Arriendo", total: 700_000, cantidad: 1 }); // mayor primero
    expect(todos.porCategoria.find((c: { categoria: string }) => c.categoria === "Servicios")).toEqual({ categoria: "Servicios", total: 30_000, cantidad: 2 });
    expect((await lista("?categoria=Servicios")).total).toBe(2);
    expect((await lista("?q=flete")).total).toBe(1);
    expect((await lista("?desde=2026-01-01&hasta=2026-01-31")).totalValor).toBe(700_000);
    const pag = await lista("?pageSize=2&page=2");
    expect(pag).toMatchObject({ total: 4, page: 2, pageSize: 2, totalValor: 735_000 });
    expect(pag.items).toHaveLength(2);
    expect((await listarGastos(peticion("/api/expenses?categoria=Inventada", { cookie }))).status).toBe(400);
  });

  it("se puede eliminar un gasto de la caja abierta (devuelve el efectivo) pero no de una caja cerrada", async () => {
    const { cookie, gasto, abrirCaja, cerrarCaja, actualJson } = await contexto();
    await abrirCaja(100_000);
    const { expense } = await (await gasto({ valor: 30_000 })).json();
    expect((await actualJson()).resumen.efectivoEsperado).toBe(70_000);
    const del = await eliminarGasto(peticion(`/api/expenses/${expense.id}`, { method: "DELETE", cookie }), ctx(expense.id));
    expect(del.status).toBe(200);
    expect((await actualJson()).resumen.efectivoEsperado).toBe(100_000);
    expect(await db.auditLog.count({ where: { accion: "GASTO_ELIMINADO", entidadId: expense.id } })).toBe(1);

    const otro = (await (await gasto({ valor: 10_000 })).json()).expense;
    await cerrarCaja(90_000);
    expect((await eliminarGasto(peticion(`/api/expenses/${otro.id}`, { method: "DELETE", cookie }), ctx(otro.id))).status).toBe(409);
    expect((await eliminarGasto(peticion("/api/expenses/99999", { method: "DELETE", cookie }), ctx(99999))).status).toBe(404);
  });

  it("401 sin sesión y 403 sin permisos", async () => {
    await contexto();
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await listarGastos(peticion("/api/expenses"))).status).toBe(401);
    expect((await listarGastos(peticion("/api/expenses", { cookie: limitado }))).status).toBe(403);
  });
});
