import Link from "next/link";
import { SearchX } from "lucide-react";
import { Logo } from "@/components/marca/Logo";

export const metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <div className="max-w-md text-center">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="mx-auto mb-5 grid size-20 place-items-center rounded-3xl bg-accent text-accent-foreground shadow-md">
          <SearchX className="size-9" />
        </div>
        <h1 className="text-3xl font-bold">No encontramos esa página</h1>
        <p className="mt-2 text-muted-foreground">Puede que el enlace esté mal escrito o que ya no exista.</p>
        <Link href="/dashboard" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          Volver al dashboard
        </Link>
      </div>
    </main>
  );
}
