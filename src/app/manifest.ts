import type { MetadataRoute } from "next";
import { datosNegocio } from "@/lib/negocio";

export const dynamic = "force-dynamic";

export default function manifest(): MetadataRoute.Manifest {
  const { nombre } = datosNegocio();
  return {
    name: `${nombre} · Papelería`,
    short_name: nombre,
    description: `Sistema administrativo de ${nombre}`,
    start_url: "/",
    display: "standalone",
    background_color: "#f6f3ff",
    theme_color: "#6d28d9",
    lang: "es",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
