import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as importar } from "@/app/api/products/import/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const CABECERA = "nombre,sku,barcode,categoria,marca,precio_compra,precio_venta,stock,stock_minimo,unidad,tipo";

async function subir(csv: string, rol: "ADMIN" | "LIMITADO" = "ADMIN") {
  const email = `${rol.toLowerCase()}@imp.com`;
  const existente = await db.user.findUnique({ where: { email }, include: { role: true } });
  const u = existente ?? (await crearUsuario(rol, email));
  return importar(peticion("/api/products/import", { method: "POST", cookie: await cookieDe(u), body: { csv } }));
}

describe("importación de productos", () => {
  beforeEach(resetDb);

  it("importa productos, crea categorías nuevas y registra el stock inicial", async () => {
    const csv = [
      CABECERA,
      "Cuaderno Norma 100h,CUA-100,7701,Cuadernos,Norma,3000,4500,20,5,und,VENTA",
      'Lápiz HB,LAP-1,7702,Lápices y esferos,"Faber, Castell",500,900,100,20,und,VENTA',
      "Resma carta,RES-1,,Papelería nueva,Reprograf,12000,18000,0,3,paquete,INSUMO",
    ].join("\n");
    const res = await subir(csv);
    expect(res.status).toBe(200);
    const r = await res.json();
    expect(r).toMatchObject({ creados: 3, omitidos: 0, errores: [] });

    expect(await db.product.count()).toBe(3);
    expect(await db.category.findFirst({ where: { nombre: "Papelería nueva" } })).not.toBeNull();
    const lapiz = await db.product.findFirstOrThrow({ where: { sku: "LAP-1" } });
    expect(lapiz).toMatchObject({ marca: "Faber, Castell", stockActual: 100, stockMinimo: 20, precioVenta: 900 });
    const resma = await db.product.findFirstOrThrow({ where: { sku: "RES-1" } });
    expect(resma.tipo).toBe("INSUMO");
    expect(await db.inventoryMovement.count({ where: { motivo: "INVENTARIO_INICIAL" } })).toBe(2);
  });

  it("usa la categoría existente sin distinguir mayúsculas ni acentos de espacio", async () => {
    const csv = `${CABECERA}\nGrapadora,GRA-1,,  oficina ,,8000,12000,5,1,und,VENTA`;
    const r = await (await subir(csv)).json();
    expect(r.creados).toBe(1);
    expect(await db.category.count({ where: { nombre: { in: ["Oficina", "oficina", "  oficina "] } } })).toBe(1);
  });

  it("importar dos veces el mismo archivo no duplica nada", async () => {
    const csv = [
      CABECERA,
      "Cuaderno,CUA-1,,Cuadernos,,3000,4500,10,2,und,VENTA",
      "Sin código,,,Cuadernos,,1000,1500,5,1,und,VENTA",
    ].join("\n");
    await subir(csv);
    const segunda = await (await subir(csv)).json();
    expect(segunda.creados).toBe(0);
    expect(segunda.omitidos).toBe(2);
    expect(segunda.errores.map((e: { mensaje: string }) => e.mensaje).every((m: string) => /ya existe/i.test(m))).toBe(true);
    expect(await db.product.count()).toBe(2);
    expect(await db.inventoryMovement.count()).toBe(2);
  });

  it("una fila mala no impide las buenas y se reporta con su número de fila", async () => {
    const csv = [
      CABECERA,
      "Bueno 1,B-1,,Cuadernos,,1000,1500,1,1,und,VENTA",
      ",B-2,,Cuadernos,,1000,1500,1,1,und,VENTA",
      "Precio malo,B-3,,Cuadernos,,mil,1500,1,1,und,VENTA",
      "Sin categoría,B-4,,,,1000,1500,1,1,und,VENTA",
      "Tipo raro,B-5,,Cuadernos,,1000,1500,1,1,und,REGALO",
      "Bueno 2,B-6,,Cuadernos,,1.500,2.500,1,1,und,VENTA",
    ].join("\n");
    const r = await (await subir(csv)).json();
    expect(r.creados).toBe(2);
    expect(r.errores.map((e: { fila: number }) => e.fila)).toEqual([3, 4, 5, 6]);
    const buenos = await db.product.findFirstOrThrow({ where: { sku: "B-6" } });
    expect(buenos).toMatchObject({ precioCompra: 1500, precioVenta: 2500 });
  });

  it("acepta columnas en otro orden, mayúsculas, acentos, ; y \\r\\n", async () => {
    const csv = "Categoría;NOMBRE;Precio_Venta;stock\r\nCuadernos;Libreta;2500;7\r\n";
    const r = await (await subir(csv)).json();
    expect(r.creados).toBe(1);
    const p = await db.product.findFirstOrThrow({ where: { nombre: "Libreta" } });
    expect(p).toMatchObject({ precioVenta: 2500, stockActual: 7, tipo: "VENTA", unidad: "und" });
  });

  it("falta una columna obligatoria o el archivo está vacío -> 400", async () => {
    const sinCategoria = await subir("nombre,sku\nX,1");
    expect(sinCategoria.status).toBe(400);
    expect((await sinCategoria.json()).error).toMatch(/categoria/i);
    expect((await subir("")).status).toBe(400);
    expect((await subir(CABECERA)).status).toBe(400);
  });

  it("Un usuario sin permisos no puede importar (403) y sin sesión es 401", async () => {
    expect((await subir(`${CABECERA}\nX,,,Cuadernos,,1,1,1,1,und,VENTA`, "LIMITADO")).status).toBe(403);
    const sinSesion = await importar(peticion("/api/products/import", { method: "POST", body: { csv: "a" } }));
    expect(sinSesion.status).toBe(401);
  });
});
