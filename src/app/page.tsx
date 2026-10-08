import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { getUsuarioActual } from "@/lib/session";

export default async function Home() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  redirect(rutaInicio(user.role.nombre));
}
