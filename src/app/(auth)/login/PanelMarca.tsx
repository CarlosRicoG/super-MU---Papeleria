"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, Boxes, Highlighter, NotebookPen, Paperclip, Pencil, Receipt, Ruler, Scissors, ShoppingCart, Wallet } from "lucide-react";
import { Logo } from "@/components/marca/Logo";
import { cn } from "@/lib/utils";

const PALABRAS = ["vende", "compra", "controla", "ahorra", "crece"];

// Útiles flotando: cada uno con su propia velocidad, giro y retraso para que nada se mueva a la vez.
const FLOTANTES = [
  { Icon: Pencil, pos: "left-[7%] top-[13%]", giro: "-14deg", tono: "bg-accent text-accent-foreground", anim: "animate-float", delay: "0s", size: "size-20" },
  { Icon: Ruler, pos: "right-[9%] top-[20%]", giro: "8deg", tono: "glass-dark text-white", anim: "animate-float-slow", delay: "-3s", size: "size-[4.5rem]" },
  { Icon: Scissors, pos: "left-[30%] top-[25%]", giro: "14deg", tono: "bg-coral text-white", anim: "animate-float-slow", delay: "-6s", size: "size-[4.5rem]" },
  { Icon: NotebookPen, pos: "right-[12%] top-[56%]", giro: "-8deg", tono: "glass-dark text-white", anim: "animate-float", delay: "-2s", size: "size-20" },
  { Icon: Highlighter, pos: "right-[7%] top-[82%]", giro: "5deg", tono: "bg-mint text-foreground", anim: "animate-float-slow", delay: "-8s", size: "size-16" },
  { Icon: Paperclip, pos: "right-[36%] top-[7%]", giro: "40deg", tono: "glass-dark text-white", anim: "animate-float", delay: "-5s", size: "size-14" },
];

const VENTAJAS = [
  { Icon: ShoppingCart, texto: "Punto de venta con escáner" },
  { Icon: Boxes, texto: "Inventario siempre al día" },
  { Icon: Wallet, texto: "Caja que cuadra" },
  { Icon: BarChart3, texto: "Ganancias en tiempo real" },
];

export function PanelMarca() {
  const panel = useRef<HTMLElement>(null);
  const [indice, setIndice] = useState(0);

  // La palabra del titular cambia sola cada par de segundos.
  useEffect(() => {
    const t = setInterval(() => setIndice((i) => (i + 1) % PALABRAS.length), 2400);
    return () => clearInterval(t);
  }, []);

  // Un foco de luz sigue al cursor.
  function moverFoco(e: React.PointerEvent) {
    const r = panel.current?.getBoundingClientRect();
    if (!r) return;
    panel.current?.style.setProperty("--mx", `${e.clientX - r.left}px`);
    panel.current?.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  return (
    <section
      ref={panel}
      onPointerMove={moverFoco}
      className="relative hidden overflow-hidden bg-brand bg-[length:220%_220%] animate-pan lg:block"
      style={{ "--mx": "50%", "--my": "40%" } as React.CSSProperties}
    >
      {/* capas de fondo */}
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="absolute inset-0 bg-dots opacity-40 [mask-image:linear-gradient(to_bottom,transparent,black_60%)]" />
      <div className="absolute -left-24 top-1/4 size-[26rem] animate-blob bg-accent/25 blur-3xl" />
      <div className="absolute -right-20 bottom-0 size-[30rem] animate-blob bg-pink/30 blur-3xl [animation-delay:-6s]" />
      <div className="absolute left-1/3 -top-24 size-80 animate-blob bg-sky/25 blur-3xl [animation-delay:-11s]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-70 transition-opacity"
        style={{ background: "radial-gradient(420px circle at var(--mx) var(--my), rgb(255 255 255 / 0.16), transparent 65%)" }}
      />

      {/* útiles flotantes */}
      {FLOTANTES.map(({ Icon, pos, giro, tono, anim, delay, size }, i) => (
        <div
          key={i}
          className={cn("absolute grid place-items-center rounded-3xl shadow-2xl", pos, tono, anim, size)}
          style={{ "--giro": giro, animationDelay: delay, transform: `rotate(${giro})` } as React.CSSProperties}
        >
          <Icon className="size-1/2" />
        </div>
      ))}

      {/* ticket decorativo con barras que crecen */}
      <div className="absolute right-[18%] top-[36%] w-44 rotate-6 animate-float-slow rounded-2xl bg-white p-4 text-neutral-800 shadow-2xl [--giro:6deg] [animation-delay:-4s]">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold text-primary">
          <Receipt className="size-4" /> Venta del día
        </div>
        <div className="flex h-16 items-end gap-1.5">
          {[40, 62, 48, 80, 58, 94, 72].map((h, i) => (
            <div
              key={i}
              className={cn("flex-1 origin-bottom animate-grow-y rounded-t-md", i === 5 ? "bg-brand-accent" : "bg-brand")}
              style={{ height: `${h}%`, animationDelay: `${0.6 + i * 0.1}s` }}
            />
          ))}
        </div>
        <div className="mt-3 h-1.5 w-2/3 rounded-full bg-neutral-200" />
        <div className="mt-1.5 h-1.5 w-1/2 rounded-full bg-neutral-200" />
      </div>

      <div className="relative z-10 flex h-full flex-col justify-between p-12">
        <div className="animate-fade-in">
          <Logo size="lg" claro />
        </div>

        <div className="max-w-xl">
          <h2 className="animate-fade-up text-5xl font-bold leading-[1.1] text-white">
            Tu papelería
            <br />
            <span className="relative inline-grid h-[1.15em] overflow-hidden align-bottom">
              {PALABRAS.map((p, i) => (
                <span
                  key={p}
                  className={cn(
                    "col-start-1 row-start-1 text-gradient-accent transition-all duration-700 ease-[var(--ease-out-expo)]",
                    i === indice ? "translate-y-0 opacity-100" : "translate-y-full opacity-0",
                  )}
                  aria-hidden={i !== indice}
                >
                  {p}
                </span>
              ))}
            </span>{" "}
            <span className="text-white">sin enredos.</span>
          </h2>
          <p className="mt-5 animate-fade-up text-lg text-white/80 [animation-delay:150ms]">
            Vende, compra y mira cuánto ganas, todo en un solo lugar.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-3">
            {VENTAJAS.map(({ Icon, texto }, i) => (
              <li
                key={texto}
                style={{ "--i": i + 3 } as React.CSSProperties}
                className="glass-dark stagger flex animate-fade-up items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <Icon className="size-4" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
