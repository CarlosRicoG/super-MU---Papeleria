import Link from "next/link";
import { Logo } from "@/components/marca/Logo";
import { GUIAS } from "@/lib/guias";
import { datosNegocio } from "@/lib/negocio";

/** Zona pública: guías de papelería para quien busca estos temas en Google o le pregunta a un asistente de IA. */
export default function GuiasLayout({ children }: { children: React.ReactNode }) {
  const n = datosNegocio();
  const lugar = [n.direccion, n.ciudad, n.departamento].filter(Boolean).join(", ");
  return (
    <div className="flex min-h-screen flex-col">
      <header className="glass sticky top-0 z-20 border-b">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/guias" aria-label={`${n.nombre}: guías de papelería`}><Logo size="sm" /></Link>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/guias" className="text-muted-foreground transition-colors hover:text-primary">Guías</Link>
            <Link href="/login" className="rounded-xl bg-brand px-3.5 py-1.5 text-white shadow-soft">Ingresar</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">{children}</main>

      <footer className="border-t bg-card">
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 text-sm text-muted-foreground">
          <p className="font-display text-base font-bold text-foreground">{n.nombre}{n.ciudad ? ` · Papelería en ${n.ciudad}` : " · Papelería"}</p>
          {(lugar || n.telefono) && <p>{[lugar, n.telefono].filter(Boolean).join(" · ")}</p>}
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {GUIAS.map((g) => (
              <li key={g.slug}><Link href={`/guias/${g.slug}`} className="hover:text-primary hover:underline">{g.titulo.split(":")[0]}</Link></li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
