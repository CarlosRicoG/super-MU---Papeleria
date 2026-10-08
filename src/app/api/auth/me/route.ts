import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { permisosDe } from "@/lib/permisos";

export const GET = conApi(async (req) => {
  const u = await requireUser(req);
  return NextResponse.json({
    user: { id: u.id, nombre: u.nombre, email: u.email, rol: u.role.nombre, permisos: permisosDe(u.role.nombre) },
  });
});
