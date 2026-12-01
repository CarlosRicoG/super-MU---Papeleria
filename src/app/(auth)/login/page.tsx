import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Logo, LogoMark } from "@/components/marca/Logo";
import { fichaLocal } from "@/lib/negocio";
import { getUsuarioActual } from "@/lib/session";
import { LoginForm } from "./LoginForm";
import { PanelMarca } from "./PanelMarca";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  robots: { index: true, follow: false },
  alternates: { canonical: "/login" },
};

export default async function LoginPage() {
  if (await getUsuarioActual()) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(fichaLocal()).replace(/</g, "\\u003c") }} />
      <PanelMarca />

      <section className="relative flex items-center justify-center overflow-hidden p-6">
        {/* luces suaves de fondo */}
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 animate-blob rounded-full bg-brand-3/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 size-72 animate-blob rounded-full bg-accent/25 blur-3xl [animation-delay:-7s]" />

        <div className="relative w-full max-w-md">
          <div className="mb-8 animate-fade-in lg:hidden">
            <Logo size="lg" />
          </div>

          <div className="glass animate-fade-up rounded-3xl p-8 shadow-lift sm:p-10">
            <div className="mb-8">
              <div className="mb-5 inline-flex animate-pop rounded-2xl shadow-glow [animation-delay:150ms]">
                <LogoMark className="size-14" />
              </div>
              <h1 className="text-4xl font-bold">
                ¡Hola <span className="text-gradient">de nuevo!</span>
              </h1>
              <p className="mt-2 text-muted-foreground">Ingresa para abrir tu turno en Super MU.</p>
            </div>
            <LoginForm />
          </div>

          <p className="mt-5 text-center text-sm animate-fade-in [animation-delay:500ms]">
            <Link href="/guias" className="font-semibold text-primary hover:underline">Guías de papelería: útiles, cuadernos, papel y más →</Link>
          </p>

          <p className="mt-4 flex animate-fade-in items-center justify-center gap-1.5 text-xs text-muted-foreground [animation-delay:600ms]">
            <ShieldCheck className="size-3.5 text-success" /> Conexión protegida · tus datos se quedan en tu negocio
          </p>
        </div>
      </section>
    </main>
  );
}
