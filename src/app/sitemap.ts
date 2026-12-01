import type { MetadataRoute } from "next";
import { GUIAS } from "@/lib/guias";
import { datosNegocio } from "@/lib/negocio";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const { url } = datosNegocio();
  if (!url) return [];
  return [
    { url: `${url}/login`, changeFrequency: "monthly", priority: 1 },
    { url: `${url}/guias`, changeFrequency: "weekly", priority: 0.9 },
    ...GUIAS.map((g) => ({ url: `${url}/guias/${g.slug}`, lastModified: g.fecha, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
