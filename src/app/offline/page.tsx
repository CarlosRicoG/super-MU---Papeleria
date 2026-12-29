import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Logo } from "@/components/marca/Logo";

export const metadata = { title: "Sin conexión", robots: { index: false } };

export default function SinConexion() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <div className="max-w-md text-center">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="mx-auto mb-5 grid size-20 place-items-center rounded-3xl bg-accent text-accent-foreground shadow-md">
          <WifiOff className="size-9" />
        </div>
        <h1 className="text-3xl font-bold">Sin conexión</h1>
        <p className="mt-2 text-muted-foreground">
          No hay internet o el servidor no responde. Por seguridad, las ventas y los datos de la tienda no se guardan en el equipo: vuelve a intentar cuando regrese la conexión.
        </p>
        <Link href="/" prefetch={false} className="mt-6 inline-flex rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          Reintentar
        </Link>
      </div>
    </main>
  );
}
