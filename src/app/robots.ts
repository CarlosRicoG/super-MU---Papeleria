import type { MetadataRoute } from "next";
import { datosNegocio } from "@/lib/negocio";

/** Rastreadores de IA que consultan la web para entrenar o para responder. */
const BOTS_IA = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"];

export const dynamic = "force-dynamic";

/** Solo la portada pública (el login) y la ficha llms.txt se dejan leer; el panel, los informes y la API son privados. */
export default function robots(): MetadataRoute.Robots {
  const { url } = datosNegocio();
  const publico = { allow: ["/login", "/guias", "/llms.txt"], disallow: ["/"] };
  return {
    rules: [{ userAgent: "*", ...publico }, { userAgent: BOTS_IA, ...publico }],
    ...(url && { sitemap: `${url}/sitemap.xml`, host: url }),
  };
}
