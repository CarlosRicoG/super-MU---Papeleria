"use client";

import { useState } from "react";

const COLORES = ["#facc15", "#a855f7", "#34d399", "#fb7185", "#38bdf8", "#f472b6", "#f59e0b"];

/** Ráfaga de confeti para celebrar (se dispara al montarse). No capta clics ni ocupa espacio. */
export function Confeti({ piezas = 42 }: { piezas?: number }) {
  const [lista] = useState(() =>
    Array.from({ length: piezas }, (_, i) => {
      const ang = (i / piezas) * Math.PI * 2 + Math.random() * 0.6;
      const fuerza = 90 + Math.random() * 170;
      return {
        color: COLORES[i % COLORES.length],
        dx: Math.cos(ang) * fuerza,
        uy: Math.sin(ang) * fuerza * 0.7 - 40,
        dy: Math.sin(ang) * fuerza * 0.7 + 180 + Math.random() * 140,
        rot: (Math.random() - 0.5) * 900,
        delay: Math.random() * 120,
        redondo: i % 3 === 0,
        ancho: 6 + Math.random() * 6,
      };
    }),
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-28 z-50" aria-hidden="true">
      {lista.map((p, i) => (
        <span
          key={i}
          className="absolute animate-confeti"
          style={{
            width: p.ancho, height: p.redondo ? p.ancho : p.ancho * 0.45, background: p.color,
            borderRadius: p.redondo ? "999px" : "2px", animationDelay: `${p.delay}ms`,
            "--dx": `${p.dx}px`, "--uy": `${p.uy}px`, "--dy": `${p.dy}px`, "--rot": `${p.rot}deg`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
