/** Código de barras Code 128 (subconjunto B: ASCII 32–126), sin dependencias. Es el que leen todos los escáneres. */
const PATRONES = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232",
] as const;
const PARADA = "2331112";
const START_B = 104;

export { PATRONES as PATRONES_CODE128 };

/** ¿Se puede codificar? Solo ASCII imprimible y al menos un carácter. */
export const esCode128B = (texto: string) => texto.length > 0 && texto.length <= 40 && /^[\x20-\x7e]+$/.test(texto);

/** Anchos de módulo alternando barra/espacio (empieza con barra), incluida la parada. */
export function anchosCode128(texto: string): number[] {
  if (!esCode128B(texto)) throw new Error("Texto no válido para Code 128");
  const valores = [START_B, ...[...texto].map((c) => c.charCodeAt(0) - 32)];
  const control = valores.reduce((s, v, i) => s + v * (i === 0 ? 1 : i), 0) % 103;
  const todos = [...valores, control].map((v) => PATRONES[v]);
  return [...todos, PARADA].join("").split("").map(Number);
}

/** SVG del código (sin texto debajo). `modulo` es el ancho de la barra más fina. */
export function svgCode128(texto: string, modulo = 2, alto = 60, margen = 10): string {
  const anchos = anchosCode128(texto);
  let x = margen;
  let barras = "";
  anchos.forEach((w, i) => {
    if (i % 2 === 0) barras += `<rect x="${x * modulo}" y="0" width="${w * modulo}" height="${alto}"/>`;
    x += w;
  });
  const ancho = (x + margen) * modulo;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="100%" height="100%" preserveAspectRatio="none" fill="#000" role="img" aria-label="Código de barras ${texto.replace(/[<>&"]/g, "")}">${barras}</svg>`;
}
