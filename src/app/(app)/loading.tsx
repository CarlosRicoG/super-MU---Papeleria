/** Esqueleto que se ve al navegar entre pantallas mientras el servidor prepara los datos. */
export default function Cargando() {
  return (
    <div className="space-y-6" role="status" aria-label="Cargando">
      <div className="space-y-3">
        <div className="skeleton h-9 w-60" />
        <div className="skeleton h-4 w-96 max-w-full opacity-70" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border bg-card p-5 shadow-soft">
            <div className="skeleton size-11 !rounded-2xl" />
            <div className="skeleton mt-4 h-3 w-24" />
            <div className="skeleton mt-2.5 h-7 w-36" style={{ animationDelay: `${i * 120}ms` }} />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border bg-card p-5 shadow-soft">
        <div className="skeleton h-5 w-48" />
        <div className="mt-6 flex h-64 items-end gap-2">
          {[40, 65, 50, 80, 55, 92, 70, 60, 85, 48, 75, 66].map((h, i) => (
            <div key={i} className="skeleton flex-1 !rounded-b-none" style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
