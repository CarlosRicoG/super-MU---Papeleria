/** Se vuelve a montar en cada navegación: cada pantalla entra con una animación suave. */
export default function Plantilla({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
