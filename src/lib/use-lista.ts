"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { llamarApi } from "./cliente";

/** Carga una URL de la API (con debounce opcional) y expone `recargar`. Pasa `null` para no cargar. */
export function useLista<T>(url: string | null, debounceMs = 0) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(url !== null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (url === null) return;
    let vigente = true;
    const t = setTimeout(async () => {
      setCargando(true);
      try {
        const res = await llamarApi(url);
        const json = await res.json().catch(() => ({}));
        if (!vigente) return;
        if (res.ok) setDatos(json as T);
        else toast.error(json.error ?? "No se pudo cargar la información");
      } catch {
        if (vigente) toast.error("No hay conexión con el servidor");
      } finally {
        if (vigente) setCargando(false);
      }
    }, debounceMs);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [url, version, debounceMs]);

  return { datos, cargando, recargar: () => setVersion((v) => v + 1) };
}
