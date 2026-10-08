export type FilaCsv = { fila: number; celdas: string[] };

const contar = (texto: string, caracter: string) => texto.split(caracter).length - 1;

/**
 * Parser CSV mínimo: comillas, comas internas, "" escapadas, saltos \r\n / \n / \r,
 * BOM y separador `,` o `;` (autodetectado en la primera línea).
 * `fila` es el número de registro original (1 = cabecera); las filas totalmente vacías se omiten.
 */
export function parsearCsv(textoCrudo: string): FilaCsv[] {
  const texto = textoCrudo.replace(/^﻿/, "");
  const primera = texto.split(/\r\n|\n|\r/, 1)[0] ?? "";
  const sep = contar(primera, ";") > contar(primera, ",") ? ";" : ",";

  const filas: FilaCsv[] = [];
  let celdas: string[] = [];
  let celda = "";
  let enComillas = false;
  let registro = 0;

  const cerrarCelda = () => {
    celdas.push(celda);
    celda = "";
  };
  const cerrarFila = () => {
    cerrarCelda();
    registro++;
    if (celdas.some((c) => c.trim() !== "")) filas.push({ fila: registro, celdas });
    celdas = [];
  };

  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (enComillas) {
      if (ch === '"') {
        if (texto[i + 1] === '"') {
          celda += '"';
          i++;
        } else enComillas = false;
      } else celda += ch;
    } else if (ch === '"' && celda === "") {
      enComillas = true;
    } else if (ch === sep) {
      cerrarCelda();
    } else if (ch === "\r") {
      if (texto[i + 1] === "\n") i++;
      cerrarFila();
    } else if (ch === "\n") {
      cerrarFila();
    } else {
      celda += ch;
    }
  }
  if (celda !== "" || celdas.length > 0) cerrarFila();
  return filas;
}
