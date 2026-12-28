import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { crearRespaldo, nombreRespaldo, podarRespaldos } from "@/lib/respaldo";
import { resetDb } from "./helpers";

describe("respaldos de la base de datos", () => {
  let carpeta: string;
  beforeEach(async () => {
    await resetDb();
    carpeta = mkdtempSync(join(tmpdir(), "mu-respaldo-"));
  });
  afterEach(() => rmSync(carpeta, { recursive: true, force: true }));

  it("el nombre lleva la fecha local del día", () => {
    expect(nombreRespaldo(new Date(2026, 9, 8, 23, 59))).toBe("super-mu-2026-10-08.db");
    expect(nombreRespaldo(new Date(2026, 0, 3, 0, 1))).toBe("super-mu-2026-01-03.db");
  });

  it("crea una copia consistente de la base, que es un SQLite válido con los datos", async () => {
    const r = await crearRespaldo(db, { carpeta, ahora: new Date(2026, 9, 8, 12) });
    expect(r.creado).toBe(true);
    expect(r.archivo).toBe(join(carpeta, "super-mu-2026-10-08.db"));
    const bytes = readFileSync(r.archivo!);
    expect(bytes.subarray(0, 15).toString("latin1")).toBe("SQLite format 3");
    expect(statSync(r.archivo!).size).toBeGreaterThan(4096);
  });

  it("no repite el respaldo del mismo día, pero sí crea uno al día siguiente", async () => {
    const dia1 = new Date(2026, 9, 8, 9);
    expect((await crearRespaldo(db, { carpeta, ahora: dia1 })).creado).toBe(true);
    const otra = await crearRespaldo(db, { carpeta, ahora: new Date(2026, 9, 8, 18) });
    expect(otra.creado).toBe(false);
    expect((await crearRespaldo(db, { carpeta, ahora: new Date(2026, 9, 9, 9) })).creado).toBe(true);
    expect(readdirSync(carpeta)).toHaveLength(2);
  });

  it("conserva solo los últimos N respaldos y no toca otros archivos", () => {
    for (let d = 1; d <= 6; d++) writeFileSync(join(carpeta, nombreRespaldo(new Date(2026, 9, d))), "x");
    writeFileSync(join(carpeta, "notas.txt"), "no borrar");
    const borrados = podarRespaldos(carpeta, 3);
    expect(borrados.sort()).toEqual(["super-mu-2026-10-01.db", "super-mu-2026-10-02.db", "super-mu-2026-10-03.db"]);
    expect(readdirSync(carpeta).sort()).toEqual(["notas.txt", "super-mu-2026-10-04.db", "super-mu-2026-10-05.db", "super-mu-2026-10-06.db"]);
  });

  it("crearRespaldo poda los viejos automáticamente", async () => {
    for (let d = 1; d <= 5; d++) writeFileSync(join(carpeta, nombreRespaldo(new Date(2026, 8, d))), "x");
    utimesSync(join(carpeta, nombreRespaldo(new Date(2026, 8, 1))), new Date(2020, 0, 1), new Date(2020, 0, 1));
    await crearRespaldo(db, { carpeta, ahora: new Date(2026, 9, 8), conservar: 3 });
    expect(readdirSync(carpeta).sort()).toEqual(["super-mu-2026-09-04.db", "super-mu-2026-09-05.db", "super-mu-2026-10-08.db"]);
  });

  it("crea la carpeta si no existe", async () => {
    const r = await crearRespaldo(db, { carpeta: join(carpeta, "sub", "carpeta"), ahora: new Date(2026, 9, 8) });
    expect(r.creado).toBe(true);
  });

  it("deja una segunda copia en la carpeta extra y la poda; si falla, el respaldo principal sigue bien", async () => {
    const extra = join(carpeta, "nube");
    const r = await crearRespaldo(db, { carpeta, ahora: new Date(2026, 9, 8, 12), carpetaExtra: extra });
    expect(r.copiaExtra).toBe(join(extra, "super-mu-2026-10-08.db"));
    expect(readFileSync(r.copiaExtra!).equals(readFileSync(r.archivo!))).toBe(true);
    // si el día ya estaba respaldado pero la carpeta extra no tenía la copia (p. ej. la USB estaba desconectada), se completa
    rmSync(extra, { recursive: true, force: true });
    const otra = await crearRespaldo(db, { carpeta, ahora: new Date(2026, 9, 8, 18), carpetaExtra: extra });
    expect(otra.creado).toBe(false);
    expect(readdirSync(extra)).toEqual(["super-mu-2026-10-08.db"]);
    // una ruta imposible no rompe el respaldo
    const mala = await crearRespaldo(db, { carpeta, ahora: new Date(2026, 9, 9, 9), carpetaExtra: join(carpeta, "super-mu-2026-10-08.db", "x") });
    expect(mala.creado).toBe(true);
    expect(mala.copiaExtra).toBeUndefined();
  });
});

describe("descarga de respaldo", () => {
  it("solo un administrador la obtiene y es una base SQLite válida", async () => {
    const { GET } = await import("@/app/api/backup/route");
    const { cookieDe, crearUsuario, peticion, resetDb } = await import("./helpers");
    await resetDb();
    const admin = await crearUsuario("ADMIN");
    const limitado = await crearUsuario("LIMITADO");
    expect((await GET(peticion("/api/backup"))).status).toBe(401);
    expect((await GET(peticion("/api/backup", { cookie: await cookieDe(limitado) }))).status).toBe(403);
    const res = await GET(peticion("/api/backup", { cookie: await cookieDe(admin) }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("super-mu-");
    expect(Buffer.from(await res.arrayBuffer()).subarray(0, 15).toString()).toBe("SQLite format 3");
  });
});
