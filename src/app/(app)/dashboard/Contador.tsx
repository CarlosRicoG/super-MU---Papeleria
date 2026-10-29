"use client";

import { useEffect, useRef, useState } from "react";
import { formatCOP } from "@/lib/money";

/** Cifra que sube desde cero hasta su valor (una sola vez al montarse; con movimiento reducido, sale directa). */
export function Contador({ valor, moneda = false, duracion = 1100 }: { valor: number; moneda?: boolean; duracion?: number }) {
  const [actual, setActual] = useState(0);
  const inicio = useRef<number | null>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return void setActual(valor);
    let marco = 0;
    inicio.current = null;
    const paso = (t: number) => {
      inicio.current ??= t;
      const p = Math.min((t - inicio.current) / duracion, 1);
      setActual(Math.round(valor * (1 - Math.pow(1 - p, 4)))); // frena al llegar
      if (p < 1) marco = requestAnimationFrame(paso);
    };
    marco = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(marco);
  }, [valor, duracion]);

  return <span className="tabular-nums">{moneda ? formatCOP(actual) : actual.toLocaleString("es-CO")}</span>;
}
