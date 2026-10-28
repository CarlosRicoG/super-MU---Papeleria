"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/** Si la URL trae `?q=`, lo vuelca en el buscador de la pantalla (lo usa la búsqueda global). */
export function useQDeUrl(setQ: (q: string) => void) {
  const q = useSearchParams().get("q");
  useEffect(() => {
    if (q !== null) setQ(q);
  }, [q, setQ]);
}
