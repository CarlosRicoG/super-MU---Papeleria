import { describe, expect, it } from "vitest";
import { aCsv } from "@/modules/reportes/csv";
import { parsearCsv } from "@/modules/productos/csv";

const reporte = {
  titulo: "Prueba",
  columnas: [
    { clave: "nombre", etiqueta: "Producto", tipo: "texto" as const },
    { clave: "total", etiqueta: "Total", tipo: "moneda" as const },
    { clave: "margen", etiqueta: "Margen %", tipo: "porcentaje" as const },
  ],
  filas: [
    { nombre: 'Lápiz "HB"; caja', total: 15000, margen: 33.3 },
    { nombre: "Línea\ncon salto", total: 0, margen: null },
  ],
  totales: { nombre: "TOTAL", total: 15000, margen: null },
};

describe("exportar reporte a CSV", () => {
  const csv = aCsv(reporte);

  it("empieza con BOM (para que Excel respete los acentos) y usa ; como separador", () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split("\r\n")[0]).toBe("﻿Producto;Total;Margen %");
  });

  it("deja los números crudos, sin formato de moneda, para poder sumarlos en Excel", () => {
    expect(csv).toContain(";15000;33.3");
    expect(csv).not.toContain("$");
  });

  it("escapa comillas, separadores y saltos de línea, y los nulos quedan vacíos", () => {
    expect(csv).toContain('"Lápiz ""HB""; caja";15000;33.3');
    expect(csv).toContain('"Línea\ncon salto";0;');
  });

  it("agrega la fila de totales al final", () => {
    const lineas = csv.trimEnd().split("\r\n");
    expect(lineas[lineas.length - 1]).toBe("TOTAL;15000;");
  });

  it("se puede volver a leer con el mismo parser que usa la importación", () => {
    const filas = parsearCsv(csv).map((f) => f.celdas);
    expect(filas[0]).toEqual(["Producto", "Total", "Margen %"]);
    expect(filas[1]).toEqual(['Lápiz "HB"; caja', "15000", "33.3"]);
    expect(filas[2]).toEqual(["Línea\ncon salto", "0", ""]);
  });

  it("sin totales no agrega fila extra", () => {
    expect(aCsv({ ...reporte, totales: null }).trimEnd().split("\r\n")).toHaveLength(3);
  });
});
