"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Si una pantalla falla al cargar, se muestra esto dentro del menú en vez de una página en blanco. */
export default function ErrorPantalla({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 grid size-20 place-items-center rounded-3xl tone-danger">
          <TriangleAlert className="size-9" />
        </div>
        <h1 className="text-2xl font-bold">Algo salió mal al cargar esta pantalla</h1>
        <p className="mt-2 text-muted-foreground">No se perdió nada de lo que ya estaba guardado. Intenta de nuevo; si sigue pasando, vuelve al inicio.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={reset}><RefreshCw /> Reintentar</Button>
          <Button asChild variant="outline"><Link href="/dashboard">Ir al dashboard</Link></Button>
        </div>
      </div>
    </div>
  );
}
