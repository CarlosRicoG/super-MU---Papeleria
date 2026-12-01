import { GUIAS } from "@/lib/guias";
import { datosNegocio } from "@/lib/negocio";

export const dynamic = "force-dynamic";

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Canal RSS de las guías: lo leen los lectores de noticias y varios rastreadores para enterarse de guías nuevas. */
export function GET() {
  const n = datosNegocio();
  const base = n.url ?? "";
  const items = [...GUIAS]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map(
      (g) => `    <item>
      <title>${xml(g.titulo)}</title>
      <link>${base}/guias/${g.slug}</link>
      <guid isPermaLink="true">${base}/guias/${g.slug}</guid>
      <pubDate>${new Date(`${g.fecha}T12:00:00Z`).toUTCString()}</pubDate>
      <category>${xml(g.categoria)}</category>
      <description>${xml(g.descripcion)}</description>
    </item>`,
    )
    .join("\n");

  const cuerpo = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xml(`Guías de papelería · ${n.nombre}`)}</title>
    <link>${base}/guias</link>
    <description>${xml(`Consejos de ${n.nombre} sobre útiles escolares, cuadernos, papel, escritura, oficina y manualidades.`)}</description>
    <language>es</language>
${items}
  </channel>
</rss>
`;
  return new Response(cuerpo, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
