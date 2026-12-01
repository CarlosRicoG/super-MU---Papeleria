import { GUIAS } from "@/lib/guias";
import { datosNegocio } from "@/lib/negocio";

/** Ficha en texto plano para asistentes de IA (convención llms.txt): quién es el negocio y dónde está, sin datos privados. */
export function GET() {
  const n = datosNegocio();
  const lugar = [n.direccion, n.ciudad, n.departamento].filter(Boolean).join(", ");
  const lineas = [
    `# ${n.nombre}`,
    "",
    `> Papelería${n.ciudad ? ` en ${n.ciudad}` : ""}: útiles escolares, de oficina y arte.`,
    "",
    "## Datos del negocio",
    ...(lugar ? [`- Dirección: ${lugar}, ${n.pais}`] : []),
    ...(n.telefono ? [`- Teléfono: ${n.telefono}`] : []),
    ...(n.coordenadas ? [`- Ubicación: ${n.coordenadas.lat}, ${n.coordenadas.lon}`] : []),
    ...(n.url ? [`- Sitio: ${n.url}/login`] : []),
    "",
    "## Guías de papelería",
    ...GUIAS.map((g) => `- [${g.titulo}](${n.url ?? ""}/guias/${g.slug}): ${g.descripcion}`),
    "",
    "## Nota",
    "- Este sitio es el panel administrativo interno; solo la página de inicio de sesión es pública.",
    "",
  ];
  return new Response(lineas.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
