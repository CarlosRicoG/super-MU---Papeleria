import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { RegistrarSW } from "@/components/layout/RegistrarSW";
import { Toaster } from "@/components/ui/sonner";
import { datosNegocio } from "@/lib/negocio";
import "./globals.css";

const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });

const negocio = datosNegocio();
const { coordenadas } = negocio;

export const viewport: Viewport = { themeColor: "#6d28d9", width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(negocio.url ?? "http://localhost:3000"),
  title: { default: `${negocio.nombre} · Papelería`, template: `%s · ${negocio.nombre}` },
  description: `Sistema administrativo de la papelería ${negocio.nombre}`,
  applicationName: negocio.nombre,
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: negocio.nombre, statusBarStyle: "default" },
  // todo es privado salvo el login, que se abre a los buscadores en su propia página
  robots: { index: false, follow: false },
  openGraph: { type: "website", locale: "es_CO", siteName: negocio.nombre, title: `${negocio.nombre} · Papelería`, images: [{ url: "/brand/logo.svg" }] },
  twitter: { card: "summary", title: `${negocio.nombre} · Papelería` },
  other: {
    ...(negocio.ciudad && { "geo.placename": negocio.ciudad }),
    ...(coordenadas && { "geo.position": `${coordenadas.lat};${coordenadas.lon}`, ICBM: `${coordenadas.lat}, ${coordenadas.lon}` }),
  },
};

// Aplica el tema guardado (o el del sistema) antes de pintar, para evitar el parpadeo.
const SCRIPT_TEMA = `try{var t=localStorage.getItem("mu_tema");if(t==="oscuro"||(t!=="claro"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${nunito.variable} ${fredoka.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>
        {children}
        <RegistrarSW />
        <Toaster richColors position="top-center" closeButton />
      </body>
    </html>
  );
}
