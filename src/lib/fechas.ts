const pad = (n: number) => String(n).padStart(2, "0");

/** 'AAAA-MM-DD' en hora local. */
export const aFechaIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const primerDiaDelMes = (d = new Date()) => aFechaIso(new Date(d.getFullYear(), d.getMonth(), 1));

export const fechaCorta = (valor: string | Date) =>
  new Date(valor).toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");

export const fechaHora = (valor: string | Date) =>
  new Date(valor).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).replace(".", "");

export const PRESETS_PERIODO = [
  { id: "hoy", etiqueta: "Hoy" },
  { id: "ayer", etiqueta: "Ayer" },
  { id: "semana", etiqueta: "Últimos 7 días" },
  { id: "mes", etiqueta: "Este mes" },
  { id: "mes_anterior", etiqueta: "Mes anterior" },
] as const;

export function rangoPreset(id: (typeof PRESETS_PERIODO)[number]["id"], hoy = new Date()) {
  const dia = (n: number) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n);
  switch (id) {
    case "hoy": return { desde: aFechaIso(hoy), hasta: aFechaIso(hoy) };
    case "ayer": return { desde: aFechaIso(dia(-1)), hasta: aFechaIso(dia(-1)) };
    case "semana": return { desde: aFechaIso(dia(-6)), hasta: aFechaIso(hoy) };
    case "mes": return { desde: primerDiaDelMes(hoy), hasta: aFechaIso(hoy) };
    case "mes_anterior": return { desde: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)), hasta: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth(), 0)) };
  }
}

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (s: string) => {
  if (!ES_FECHA.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  return aFechaIso(new Date(y, m - 1, d)) === s;
};

/** Período elegido por URL: un atajo (`?p=`) o un rango propio (`?desde=&hasta=`). Sin nada válido, el mes en curso. */
export function resolverPeriodo(
  { p, desde, hasta }: { p?: string; desde?: string; hasta?: string },
  hoy = new Date(),
): { activo: string; rango: { desde: string; hasta: string } | undefined } {
  const preset = PRESETS_PERIODO.find((x) => x.id === p);
  if (preset) return { activo: preset.id, rango: rangoPreset(preset.id, hoy) };
  if (desde && hasta && fechaValida(desde) && fechaValida(hasta) && desde <= hasta) return { activo: "rango", rango: { desde, hasta } };
  return { activo: "mes", rango: undefined };
}
