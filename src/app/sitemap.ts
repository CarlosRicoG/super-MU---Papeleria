import type { MetadataRoute } from "next";
import { datosNegocio } from "@/lib/negocio";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const { url } = datosNegocio();
  return url ? [{ url: `${url}/login`, changeFrequency: "monthly", priority: 1 }] : [];
}
