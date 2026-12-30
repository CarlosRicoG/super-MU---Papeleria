import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/hash";
import { ROLES } from "@/lib/permisos";
import { normalizarEmail } from "@/modules/auth/service";
import type { ActualizarUsuarioInput, CrearUsuarioInput } from "./schema";

export const usuarioSelect = {
  id: true,
  nombre: true,
  email: true,
  activo: true,
  createdAt: true,
  role: { select: { id: true, nombre: true } },
} satisfies Prisma.UserSelect;

export const listarUsuarios = () => db.user.findMany({ select: usuarioSelect, orderBy: { nombre: "asc" } });

/** Garantiza que existan todos los roles del sistema (una base creada antes de agregar un rol lo recibe aquí). */
export async function listarRoles() {
  for (const nombre of ROLES) await db.role.upsert({ where: { nombre }, update: {}, create: { nombre } });
  return db.role.findMany({ orderBy: { id: "asc" } });
}

export async function crearUsuario(actorId: number, input: CrearUsuarioInput) {
  const email = normalizarEmail(input.email);
  if (await db.user.findUnique({ where: { email } })) throw new ApiError(409, "Ya existe un usuario con ese correo");
  const role = await db.role.findUnique({ where: { id: input.roleId } });
  if (!role) throw new ApiError(400, "El rol elegido no existe");
  const passwordHash = await hashPassword(input.password);

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { nombre: input.nombre, email, passwordHash, roleId: role.id },
      select: usuarioSelect,
    });
    await registrarAuditoria(tx, {
      userId: actorId,
      accion: "USUARIO_CREADO",
      entidad: "User",
      entidadId: user.id,
      detalle: { email, rol: role.nombre },
    });
    return user;
  });
}

export async function actualizarUsuario(actorId: number, id: number, input: ActualizarUsuarioInput) {
  const actual = await db.user.findUnique({ where: { id }, include: { role: true } });
  if (!actual) throw new ApiError(404, "Usuario no encontrado");

  let rolDestino = actual.role;
  if (input.roleId !== undefined && input.roleId !== actual.roleId) {
    const nuevo = await db.role.findUnique({ where: { id: input.roleId } });
    if (!nuevo) throw new ApiError(400, "El rol elegido no existe");
    rolDestino = nuevo;
  }

  const dejaDeSerAdminActivo =
    actual.role.nombre === "ADMIN" && actual.activo && (input.activo === false || rolDestino.nombre !== "ADMIN");
  const data: Prisma.UserUncheckedUpdateInput = {};
  if (input.nombre !== undefined) data.nombre = input.nombre;
  if (input.roleId !== undefined) data.roleId = rolDestino.id;
  if (input.activo !== undefined) {
    data.activo = input.activo;
    if (input.activo) Object.assign(data, { intentosFallidos: 0, bloqueadoHasta: null });
    else data.sesionesDesde = new Date(); // al reactivarlo, las sesiones viejas no reviven
  }
  if (input.password !== undefined) {
    data.passwordHash = await hashPassword(input.password);
    Object.assign(data, { intentosFallidos: 0, bloqueadoHasta: null, sesionesDesde: new Date() });
  }

  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id }, data, select: usuarioSelect });
    if (dejaDeSerAdminActivo) {
      // Se cuenta DESPUÉS de escribir y dentro de la transacción: si quedó en 0, se revierte todo.
      const admins = await tx.user.count({ where: { activo: true, role: { nombre: "ADMIN" } } });
      if (admins === 0) throw new ApiError(409, "Debe quedar al menos un administrador activo");
    }
    await registrarAuditoria(tx, {
      userId: actorId,
      accion: "USUARIO_ACTUALIZADO",
      entidad: "User",
      entidadId: id,
      detalle: {
        nombre: input.nombre,
        rol: input.roleId !== undefined ? rolDestino.nombre : undefined,
        activo: input.activo,
        passwordReseteada: input.password !== undefined || undefined,
      },
    });
    return user;
  });
}
