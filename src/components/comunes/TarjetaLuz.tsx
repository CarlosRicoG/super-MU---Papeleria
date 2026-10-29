"use client";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Tarjeta con una luz suave que sigue al cursor. Recibe contenido ya armado, así que puede envolver piezas del servidor. */
export function TarjetaLuz({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  function mover(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  }
  return (
    <Card onPointerMove={mover} className={cn("spot", className)} style={style}>
      {children}
    </Card>
  );
}
