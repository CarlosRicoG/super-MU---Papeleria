import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function TarjetaCifra({ titulo, valor, detalle, Icon, tono }: { titulo: string; valor: string; detalle?: string; Icon: LucideIcon; tono: string }) {
  return (
    <Card className="rounded-2xl">
      <CardContent className="flex items-center gap-4 p-5">
        <div className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tono)}>
          <Icon className="size-6" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{titulo}</p>
          <p className="truncate font-display text-2xl font-bold">{valor}</p>
          {detalle && <p className="truncate text-xs text-muted-foreground">{detalle}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
