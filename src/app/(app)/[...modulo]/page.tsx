import { notFound, redirect } from "next/navigation";
import { Hammer } from "lucide-react";
import { itemParaRuta, rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";

export default async function ProximamentePage({ params }: { params: Promise<{ modulo: string[] }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  const ruta = "/" + (await params).modulo.join("/");
  const item = itemParaRuta(ruta);
  if (!item) notFound();
  if (!tienePermiso(user.role.nombre, item.permiso)) redirect(rutaInicio(user.role.nombre));

  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 grid size-20 place-items-center rounded-3xl bg-accent text-accent-foreground shadow-md">
          <Hammer className="size-9" />
        </div>
        <h1 className="text-3xl font-bold">{item.label}</h1>
        <p className="mt-2 text-muted-foreground">Estamos construyendo esta sección. Muy pronto estará lista.</p>
      </div>
    </div>
  );
}
