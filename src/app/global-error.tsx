"use client";

import { useEffect } from "react";

/** Último respaldo: si falla la estructura raíz (o el login), se muestra esto en vez de la pantalla genérica de Next. Va con estilos propios porque aquí no existen ni el tema ni las fuentes. */
export default function ErrorGlobal({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="es">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f6f3ff", color: "#1e1b2e", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>Algo salió mal</h1>
          <p style={{ margin: "0 0 24px", color: "#5b5775" }}>No se perdió nada de lo que ya estaba guardado. Intenta de nuevo; si sigue pasando, recarga la página.</p>
          <button
            type="button"
            onClick={reset}
            style={{ cursor: "pointer", border: 0, borderRadius: 12, padding: "10px 20px", fontSize: 15, fontWeight: 700, color: "#fff", background: "linear-gradient(135deg,#6d28d9,#8b5cf6)" }}
          >
            Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}
