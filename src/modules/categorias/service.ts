import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import type { ActualizarCategoriaInput, CrearCategoriaInput } from "./schema";

type Cliente = Prisma.TransactionClient | typeof db;

const clave = (n: string) => n.trim().toLowerCase();

async function existeNombre(c: Cliente, nombre: string, exceptoId?: number) {
  const todas = await c.category.findMany({ select: { id: true, nombre: true } });
  return todas.some((x) => x.id !== exceptoId && clave(x.nombre) === clave(nombre));
}

export async function listarCategorias() {
  const filas = await db.category.findMany({
    orderBy: { nombre: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return filas.map(({ _count, ...c }) => ({ ...c, productos: _count.products }));
}

export async function crearCategoria(actorId: number, input: CrearCategoriaInput) {
  if (await existeNombre(db, input.nombre)) throw new ApiError(409, "Ya existe una categoría con ese nombre");
  return db.$transaction(async (tx) => {
    const category = await tx.category.create({ data: { nombre: input.nombre } });
    await registrarAuditoria(tx, {
      userId: actorId, accion: "CATEGORIA_CREADA", entidad: "Category", entidadId: category.id, detalle: { nombre: input.nombre },
    });
    return category;
  });
}

export async function actualizarCategoria(actorId: number, id: number, input: ActualizarCategoriaInput) {
  const actual = await db.category.findUnique({ where: { id } });
  if (!actual) throw new ApiError(404, "Categoría no encontrada");
  if (input.nombre !== undefined && (await existeNombre(db, input.nombre, id))) {
    throw new ApiError(409, "Ya existe una categoría con ese nombre");
  }
  return db.$transaction(async (tx) => {
    const category = await tx.category.update({ where: { id }, data: input });
    await registrarAuditoria(tx, {
      userId: actorId, accion: "CATEGORIA_ACTUALIZADA", entidad: "Category", entidadId: id, detalle: input,
    });
    return category;
  });
}

/** Busca por nombre (sin distinguir mayúsculas) o crea la categoría. Usado por la importación. */
export async function obtenerOCrearCategoriaPorNombre(tx: Prisma.TransactionClient, nombreCrudo: string) {
  const nombre = nombreCrudo.trim();
  const todas = await tx.category.findMany();
  const existente = todas.find((c) => clave(c.nombre) === clave(nombre));
  return existente ?? tx.category.create({ data: { nombre } });
}
