import { redirect } from "next/navigation";
import { Highlighter, NotebookPen, Paperclip, Pencil, Ruler, Scissors } from "lucide-react";
import { Logo } from "@/components/marca/Logo";
import { getUsuarioActual } from "@/lib/session";
import { LoginForm } from "./LoginForm";

const DECORACION = [
  { Icon: Pencil, pos: "left-[8%] top-[14%]", giro: "-rotate-12", tono: "bg-accent text-accent-foreground" },
  { Icon: Ruler, pos: "right-[10%] top-[22%]", giro: "rotate-6", tono: "bg-white/15 text-white" },
  { Icon: Scissors, pos: "left-[16%] top-[52%]", giro: "rotate-12", tono: "bg-coral text-white" },
  { Icon: NotebookPen, pos: "right-[14%] top-[58%]", giro: "-rotate-6", tono: "bg-white/15 text-white" },
  { Icon: Highlighter, pos: "right-[10%] top-[80%]", giro: "rotate-3", tono: "bg-mint text-foreground" },
  { Icon: Paperclip, pos: "right-[34%] top-[8%]", giro: "rotate-45", tono: "bg-white/15 text-white" },
];

export const metadata = { title: "Iniciar sesión" };

export default async function LoginPage() {
  if (await getUsuarioActual()) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#4c1d95] via-primary to-[#7c3aed] lg:block">
        {DECORACION.map(({ Icon, pos, giro, tono }, i) => (
          <div key={i} className={`absolute ${pos} ${giro} ${tono} grid size-20 place-items-center rounded-3xl shadow-xl backdrop-blur`}>
            <Icon className="size-9" />
          </div>
        ))}
        <div className="absolute -bottom-24 -left-24 size-96 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative z-10 flex h-full flex-col justify-between p-12">
          <Logo size="lg" claro />
          <div className="max-w-md">
            <h2 className="text-5xl font-bold leading-tight text-white">
              Tu papelería, <span className="text-accent">bajo control.</span>
            </h2>
            <p className="mt-4 text-lg text-white/80">Vende, compra y mira cuánto ganas, todo en un solo lugar.</p>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo size="lg" />
          </div>
          <h1 className="text-3xl font-bold">¡Hola de nuevo!</h1>
          <p className="mb-8 mt-1 text-muted-foreground">Ingresa para abrir tu turno en Super MU.</p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
