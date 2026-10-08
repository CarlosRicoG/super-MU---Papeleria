const formato = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export const formatCOP = (valor: number) => formato.format(valor);

/** Versión abreviada para ejes y etiquetas pequeñas: $45 mil, $1,5 M, $2,3 mil M. */
export function formatCorto(valor: number): string {
  const signo = valor < 0 ? "-" : "";
  const a = Math.abs(valor);
  const uno = (n: number) => n.toFixed(1).replace(".", ",").replace(/,0$/, "");
  if (a >= 1e9) return `${signo}$${uno(a / 1e9)} mil M`;
  if (a >= 1e6) return `${signo}$${uno(a / 1e6)} M`;
  if (a >= 1e3) return `${signo}$${Math.round(a / 1e3)} mil`;
  return `${signo}$${a}`;
}

export function parseCOP(texto: string): number {
  const digitos = texto.replace(/\D/g, "");
  return digitos ? Number(digitos) : 0;
}
