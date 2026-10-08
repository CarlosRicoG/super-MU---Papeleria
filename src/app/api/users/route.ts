import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearUsuarioSchema } from "@/modules/usuarios/schema";
import { crearUsuario, listarUsuarios } from "@/modules/usuarios/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "admin.usuarios");
  return NextResponse.json({ users: await listarUsuarios() });
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "admin.usuarios");
  const input = crearUsuarioSchema.parse(await leerJson(req));
  return NextResponse.json({ user: await crearUsuario(actor.id, input) }, { status: 201 });
});
