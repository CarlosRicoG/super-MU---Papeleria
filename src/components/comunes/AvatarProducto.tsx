import { cn } from "@/lib/utils";

const PARES: [string, string][] = [
  ["#6d28d9", "#a855f7"],
  ["#f59e0b", "#fde047"],
  ["#059669", "#34d399"],
  ["#e11d48", "#fb7185"],
  ["#0284c7", "#38bdf8"],
  ["#c026d3", "#f472b6"],
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Dos letras del nombre sobre un degradado que siempre es el mismo para el mismo producto. */
export function AvatarProducto({ nombre, className }: { nombre: string; className?: string }) {
  const palabras = nombre.split(/\s+/).filter((w) => w.length > 2 || /\d/.test(w));
  const letras = ((palabras[0]?.[0] ?? nombre[0] ?? "?") + (palabras[1]?.[0] ?? palabras[0]?.[1] ?? "")).toUpperCase();
  const i = hash(nombre) % PARES.length;
  const [a, b] = PARES[i];
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-9 shrink-0 place-items-center rounded-xl font-display text-[0.8rem] font-bold shadow-sm", i === 1 ? "text-amber-950" : "text-white", className)}
      style={{ backgroundImage: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {letras}
    </span>
  );
}
