import type { MetadataRoute } from "next";
import { datosNegocio } from "@/lib/negocio";

export const dynamic = "force-dynamic";

export default function manifest(): MetadataRoute.Manifest {
  const { nombre } = datosNegocio();
  return {
    name: `${nombre} · Papelería`,
    short_name: nombre,
    description: `Sistema administrativo de ${nombre}`,
    id: "/",
    scope: "/",
    start_url: "/",
    orientation: "any",
    categories: ["business", "productivity", "shopping"],
    // Atajos al mantener pulsado el ícono de la app instalada (tablet o celular)
    shortcuts: [
      { name: "Nueva venta", short_name: "Vender", url: "/ventas/nueva" },
      { name: "Caja actual", short_name: "Caja", url: "/caja" },
      { name: "Clientes y fiados", short_name: "Fiados", url: "/ventas/clientes" },
    ],
    display: "standalone",
    background_color: "#f6f3ff",
    theme_color: "#6d28d9",
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
