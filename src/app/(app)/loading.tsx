/** Esqueleto que se ve al navegar entre pantallas mientras el servidor prepara los datos. */
export default function Cargando() {
  return (
    <div className="animate-pulse space-y-6" role="status" aria-label="Cargando">
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-xl bg-muted" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-muted/70" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-2xl border bg-card" />
        ))}
      </div>
      <div className="h-96 rounded-2xl border bg-card" />
    </div>
  );
}
