import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { tienePermiso } from "@/lib/permisos";
import { buscarGlobal } from "@/modules/busqueda/service";

export const GET = conApi(async (req) => {
  const user = await requireUser(req);
  const r = await buscarGlobal(req.nextUrl.searchParams.get("q") ?? "");
  const rol = user.role.nombre;
  return NextResponse.json({
    productos: tienePermiso(rol, "productos.consultar") ? r.productos : [],
    proveedores: tienePermiso(rol, "proveedores.gestionar") ? r.proveedores : [],
    clientes: tienePermiso(rol, "clientes.gestionar") ? r.clientes : [],
    ventas: tienePermiso(rol, "ventas.ver_todas") ? r.ventas : [],
    compras: tienePermiso(rol, "compras.gestionar") ? r.compras : [],
  });
});
