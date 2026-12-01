import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { GUIAS, fechaLarga } from "@/lib/guias";
import { datosNegocio } from "@/lib/negocio";

export const dynamic = "force-dynamic";

const n = datosNegocio();
const titulo = `Guías de papelería${n.ciudad ? ` en ${n.ciudad}` : ""}`;
const descripcion = `Consejos de ${n.nombre} sobre útiles escolares, cuadernos, papel, escritura, oficina y manualidades.`;

export const metadata: Metadata = {
  title: titulo,
  description: descripcion,
  robots: { index: true, follow: true },
  alternates: { canonical: "/guias", types: { "application/rss+xml": "/guias/feed.xml" } },
  openGraph: { title: titulo, description: descripcion, type: "website", url: "/guias" },
};

export default function GuiasPage() {
  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: titulo,
            description: descripcion,
            inLanguage: "es",
            mainEntity: {
              "@type": "ItemList",
              itemListElement: GUIAS.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.titulo, ...(n.url && { url: `${n.url}/guias/${g.slug}` }) })),
            },
          }).replace(/</g, "\\u003c"),
        }}
      />
      <div className="space-y-3">
        <p className="eyebrow">Blog de papelería</p>
        <h1 className="page-title">{titulo}</h1>
        <p className="max-w-2xl text-lg text-muted-foreground">{descripcion}</p>
      </div>

      <ul className="stagger grid gap-5 sm:grid-cols-2">
        {GUIAS.map((g, i) => (
          <li key={g.slug} style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/guias/${g.slug}`} className="lift group flex h-full flex-col gap-3 rounded-2xl border bg-card p-6 shadow-soft">
              <span className="tone-brand w-fit rounded-full px-2.5 py-0.5 text-xs font-bold">{g.categoria}</span>
              <h2 className="font-display text-xl font-bold leading-snug group-hover:text-primary">{g.titulo}</h2>
              <p className="flex-1 text-sm text-muted-foreground">{g.descripcion}</p>
              <p className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><Clock className="size-3.5" /> {g.minutos} min · {fechaLarga(g.fecha)}</span>
                <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-1" />
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
