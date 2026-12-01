import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { GUIAS, fechaLarga, guiaPorSlug } from "@/lib/guias";
import { datosNegocio } from "@/lib/negocio";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = guiaPorSlug((await params).slug);
  if (!g) return {};
  return {
    title: g.titulo,
    description: g.descripcion,
    robots: { index: true, follow: true },
    alternates: { canonical: `/guias/${g.slug}` },
    openGraph: { title: g.titulo, description: g.descripcion, type: "article", url: `/guias/${g.slug}`, publishedTime: g.fecha, section: g.categoria },
  };
}

const jsonLd = (o: object) => JSON.stringify(o).replace(/</g, "\\u003c");

export default async function GuiaPage({ params }: Props) {
  const g = guiaPorSlug((await params).slug);
  if (!g) notFound();
  const n = datosNegocio();
  const base = n.url ?? "";
  const otras = GUIAS.filter((x) => x.slug !== g.slug).slice(0, 3);

  const articulo = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.titulo,
    description: g.descripcion,
    datePublished: g.fecha,
    dateModified: g.fecha,
    inLanguage: "es",
    articleSection: g.categoria,
    ...(base && { mainEntityOfPage: `${base}/guias/${g.slug}` }),
    author: { "@type": "Organization", name: n.nombre },
    publisher: { "@type": "Organization", name: n.nombre, ...(base && { logo: { "@type": "ImageObject", url: `${base}/brand/logo.svg` } }) },
  };
  const preguntas = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: g.preguntas.map((p) => ({ "@type": "Question", name: p.pregunta, acceptedAnswer: { "@type": "Answer", text: p.respuesta } })),
  };
  const migas = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Guías", ...(base && { item: `${base}/guias` }) },
      { "@type": "ListItem", position: 2, name: g.titulo, ...(base && { item: `${base}/guias/${g.slug}` }) },
    ],
  };

  return (
    <article className="mx-auto max-w-2xl space-y-8">
      {[articulo, preguntas, migas].map((o, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(o) }} />
      ))}

      <Link href="/guias" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"><ArrowLeft className="size-4" /> Todas las guías</Link>

      <header className="space-y-3">
        <span className="tone-brand rounded-full px-2.5 py-0.5 text-xs font-bold">{g.categoria}</span>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{g.titulo}</h1>
        <p className="text-lg text-muted-foreground">{g.descripcion}</p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="size-4" /> {g.minutos} min de lectura · {fechaLarga(g.fecha)}</p>
      </header>

      {g.secciones.map((s) => (
        <section key={s.titulo} className="space-y-3">
          <h2 className="font-display text-2xl font-bold">{s.titulo}</h2>
          {s.parrafos.map((p) => <p key={p} className="leading-relaxed">{p}</p>)}
          {s.lista && (
            <ul className="list-disc space-y-1.5 pl-6 marker:text-primary">
              {s.lista.map((li) => <li key={li}>{li}</li>)}
            </ul>
          )}
        </section>
      ))}

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {g.preguntas.map((p) => (
            <details key={p.pregunta} className="group rounded-2xl border bg-card p-4 shadow-soft open:shadow-lift">
              <summary className="cursor-pointer font-semibold marker:text-primary">{p.pregunta}</summary>
              <p className="mt-2 text-muted-foreground">{p.respuesta}</p>
            </details>
          ))}
        </div>
      </section>

      <aside className="rounded-3xl bg-brand p-6 text-white shadow-glow">
        <p className="font-display text-xl font-bold">Encuentra todo esto en {n.nombre}{n.ciudad ? `, tu papelería en ${n.ciudad}` : ""}</p>
        <p className="mt-1 text-white/85">{[n.direccion, n.telefono && `Llámanos al ${n.telefono}`].filter(Boolean).join(" · ") || "Pregunta en tienda por lo que necesites y te ayudamos a elegir."}</p>
      </aside>

      <nav aria-label="Otras guías" className="space-y-3 border-t pt-6">
        <p className="eyebrow">Sigue leyendo</p>
        <ul className="grid gap-3 sm:grid-cols-3">
          {otras.map((o) => (
            <li key={o.slug}><Link href={`/guias/${o.slug}`} className="lift block h-full rounded-xl border bg-card p-4 text-sm font-semibold shadow-soft hover:text-primary">{o.titulo}</Link></li>
          ))}
        </ul>
      </nav>
    </article>
  );
}
