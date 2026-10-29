import type { LucideIcon } from "lucide-react";

export function EstadoVacio({ Icon, titulo, texto }: { Icon: LucideIcon; titulo: string; texto?: string }) {
  return (
    <div className="grid animate-fade-up place-items-center gap-2 px-6 py-14 text-center">
      <div className="relative">
        <div className="absolute inset-0 -z-10 scale-150 animate-pulse rounded-full bg-primary/10 blur-xl" />
        <div className="grid size-16 animate-float place-items-center rounded-3xl bg-brand text-primary-foreground shadow-glow [--giro:-4deg]">
          <Icon className="size-8" />
        </div>
      </div>
      <p className="mt-2 font-display text-title font-bold">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-muted-foreground">{texto}</p>}
    </div>
  );
}
