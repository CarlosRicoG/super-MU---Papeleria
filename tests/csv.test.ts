import { describe, expect, it } from "vitest";
import { parsearCsv } from "@/modules/productos/csv";

const celdas = (texto: string) => parsearCsv(texto).map((r) => r.celdas);

describe("parser CSV", () => {
  it("lee filas simples separadas por coma", () => {
    expect(celdas("a,b,c\n1,2,3")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
  });
  it("respeta comillas, comas internas y comillas escapadas", () => {
    expect(celdas('nombre,nota\n"Lápiz, HB","dice ""hola"""')).toEqual([
      ["nombre", "nota"],
      ["Lápiz, HB", 'dice "hola"'],
    ]);
  });
  it("acepta saltos \\r\\n y \\r", () => {
    expect(celdas("a,b\r\n1,2\r\n3,4")).toEqual([["a", "b"], ["1", "2"], ["3", "4"]]);
    expect(celdas("a,b\r1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("ignora el BOM inicial", () => {
    expect(celdas("﻿nombre,sku\nX,1")[0]).toEqual(["nombre", "sku"]);
  });
  it("detecta punto y coma como separador (Excel en español)", () => {
    expect(celdas("nombre;sku\nX;1")).toEqual([["nombre", "sku"], ["X", "1"]]);
  });
  it("salta filas vacías pero conserva el número de fila original", () => {
    const filas = parsearCsv("a,b\n\n1,2\n,\n3,4");
    expect(filas.map((r) => r.fila)).toEqual([1, 3, 5]);
  });
  it("campo entre comillas con salto de línea interno", () => {
    expect(celdas('a,b\n"uno\ndos",x')[1]).toEqual(["uno\ndos", "x"]);
  });
  it("texto vacío no revienta", () => {
    expect(parsearCsv("")).toEqual([]);
  });
});
