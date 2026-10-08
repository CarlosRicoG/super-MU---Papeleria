import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as listar } from "@/app/api/audit/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

describe("auditoría", () => {
  beforeEach(resetDb);

  async function contexto() {
    const admin = await crearUsuario("ADMIN");
    const otro = await crearUsuario("EXTRA");
    const cookie = await cookieDe(admin);
    const log = (userId: number | null, accion: string, entidad: string, entidadId: number | null, fecha: Date, detalle?: unknown) =>
      db.auditLog.create({ data: { userId, accion, entidad, entidadId, fecha, detalle: detalle === undefined ? null : JSON.stringify(detalle) } });
    const lista = async (qs = "") => (await (await listar(peticion(`/api/audit${qs}`, { cookie }))).json());
    return { admin, otro, cookie, log, lista };
  }

  it("lista del más reciente al más antiguo, con quién lo hizo y el detalle ya interpretado", async () => {
    const { admin, log, lista } = await contexto();
    await log(admin.id, "VENTA_CREADA", "Sale", 7, new Date(2026, 9, 1, 10), { nro: 7, total: 12000 });
    await log(admin.id, "COMPRA_CONFIRMADA", "Purchase", 3, new Date(2026, 9, 3, 9), { total: 500000 });
    await log(null, "SISTEMA", "Backup", null, new Date(2026, 9, 2, 3));
    const r = await lista();
    expect(r.total).toBe(3);
    expect(r.items.map((x: { accion: string }) => x.accion)).toEqual(["COMPRA_CONFIRMADA", "SISTEMA", "VENTA_CREADA"]);
    expect(r.items[0]).toMatchObject({ user: { nombre: "Test ADMIN" }, entidad: "Purchase", entidadId: 3, detalle: { total: 500000 } });
    expect(r.items[1].user).toBeNull();
    expect(r.items[1].detalle).toBeNull();
  });

  it("filtra por acción, entidad, usuario, fechas y texto", async () => {
    const { admin, otro, log, lista } = await contexto();
    await log(admin.id, "VENTA_CREADA", "Sale", 1, new Date(2026, 8, 5, 10), { nro: 1 });
    await log(admin.id, "VENTA_ANULADA", "Sale", 1, new Date(2026, 8, 6, 10), { motivo: "Se equivocó de producto" });
    await log(otro.id, "PRODUCTO_CREADO", "Product", 9, new Date(2026, 8, 20, 10), { nombre: "Cuaderno Norma" });
    expect((await lista("?accion=VENTA_CREADA")).total).toBe(1);
    expect((await lista("?entidad=Sale")).total).toBe(2);
    expect((await lista(`?userId=${otro.id}`)).total).toBe(1);
    expect((await lista("?desde=2026-09-06&hasta=2026-09-06")).total).toBe(1);
    expect((await lista("?q=equivoc")).items[0].accion).toBe("VENTA_ANULADA"); // busca dentro del detalle
    expect((await lista("?q=norma")).items[0].accion).toBe("PRODUCTO_CREADO");
    expect((await lista("?q=VENTA")).total).toBe(2); // y en el nombre de la acción
  });

  it("pagina y ofrece las acciones y usuarios disponibles para los filtros", async () => {
    const { admin, log, lista } = await contexto();
    for (let i = 0; i < 5; i++) await log(admin.id, i % 2 ? "A_ACCION" : "B_ACCION", "Sale", i, new Date(2026, 8, 1 + i));
    const pag = await lista("?pageSize=2&page=3");
    expect(pag).toMatchObject({ total: 5, page: 3, pageSize: 2 });
    expect(pag.items).toHaveLength(1);
    expect(pag.acciones).toEqual(["A_ACCION", "B_ACCION"]);
    expect(pag.usuarios.map((u: { nombre: string }) => u.nombre)).toEqual(expect.arrayContaining(["Test ADMIN"]));
  });

  it("un detalle que no es JSON válido no rompe el listado", async () => {
    const { admin, lista } = await contexto();
    await db.auditLog.create({ data: { userId: admin.id, accion: "RARO", entidad: "X", detalle: "{esto no es json" } });
    const r = await lista();
    expect(r.items[0].detalle).toBe("{esto no es json");
  });

  it("valida filtros (400) y exige permiso (401/403)", async () => {
    const { cookie } = await contexto();
    expect((await listar(peticion("/api/audit?desde=ayer", { cookie }))).status).toBe(400);
    expect((await listar(peticion("/api/audit?userId=abc", { cookie }))).status).toBe(400);
    const limitado = await cookieDe(await crearUsuario("LIMITADO"));
    expect((await listar(peticion("/api/audit"))).status).toBe(401);
    expect((await listar(peticion("/api/audit", { cookie: limitado }))).status).toBe(403);
  });
});
