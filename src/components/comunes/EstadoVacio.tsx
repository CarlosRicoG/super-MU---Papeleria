import type { LucideIcon } from "lucide-react";

export function EstadoVacio({ Icon, titulo, texto }: { Icon: LucideIcon; titulo: string; texto?: string }) {
  return (
    <div className="grid place-items-center gap-2 px-6 py-14 text-center">
      <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
        <Icon className="size-7" />
      </div>
      <p className="font-display text-lg font-bold">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-muted-foreground">{texto}</p>}
    </div>
  );
}
