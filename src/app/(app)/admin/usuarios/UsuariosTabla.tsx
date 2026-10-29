"use client";

import { llamarApi } from "@/lib/cliente";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ETIQUETA_ROL } from "@/lib/permisos";

export type UsuarioFila = { id: number; nombre: string; email: string; activo: boolean; role: { id: number; nombre: string } };
export type RolOpcion = { id: number; nombre: string };

type Formulario = { nombre: string; email: string; password: string; roleId: string; activo: boolean };
const VACIO: Formulario = { nombre: "", email: "", password: "", roleId: "", activo: true };

export function UsuariosTabla({ usuarios, roles }: { usuarios: UsuarioFila[]; roles: RolOpcion[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<UsuarioFila | null>(null);
  const [form, setForm] = useState<Formulario>(VACIO);
  const [guardando, setGuardando] = useState(false);

  function nuevo() {
    setEditando(null);
    setForm(VACIO);
    setAbierto(true);
  }

  function editar(u: UsuarioFila) {
    setEditando(u);
    setForm({ nombre: u.nombre, email: u.email, password: "", roleId: String(u.role.id), activo: u.activo });
    setAbierto(true);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const roleId = Number(form.roleId);
      const res = editando
        ? await llamarApi(`/api/users/${editando.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              nombre: form.nombre,
              roleId,
              activo: form.activo,
              ...(form.password ? { password: form.password } : {}),
            }),
          })
        : await llamarApi("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nombre: form.nombre, email: form.email, password: form.password, roleId }),
          });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo guardar");
        return;
      }
      toast.success(editando ? "Usuario actualizado" : "Usuario creado");
      setAbierto(false);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Usuarios</h1>
          <p className="text-muted-foreground">Quién puede entrar a Super MU y con qué rol.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="/api/backup" download title="Descarga una copia de toda la base de datos"><Download /> Descargar respaldo</a>
          </Button>
          <Button onClick={nuevo}>
            <Plus /> Nuevo usuario
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead className="hidden sm:table-cell">Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.nombre}</TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">{u.email}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{ETIQUETA_ROL[u.role.nombre] ?? u.role.nombre}</Badge>
                </TableCell>
                <TableCell>
                  <Badge className={u.activo ? "bg-mint/25 text-success hover:bg-mint/25" : "bg-coral/20 text-destructive hover:bg-coral/20"}>
                    {u.activo ? "Activo" : "Inactivo"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => editar(u)} aria-label={`Editar ${u.nombre}`}>
                    <Pencil />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="rounded-2xl">
          <form onSubmit={guardar} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editando ? "Editar usuario" : "Nuevo usuario"}</DialogTitle>
              <DialogDescription>
                {editando ? "Deja la contraseña vacía para no cambiarla." : "Asigna un rol y una contraseña inicial."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="u-nombre">Nombre</Label>
              <Input id="u-nombre" required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-email">Correo</Label>
              <Input id="u-email" type="email" required disabled={!!editando} value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-pass">{editando ? "Nueva contraseña (opcional)" : "Contraseña"}</Label>
              <Input id="u-pass" type="password" autoComplete="new-password" minLength={8} required={!editando}
                value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Rol</Label>
              <Select value={form.roleId} onValueChange={(v) => setForm({ ...form, roleId: v })}>
                <SelectTrigger><SelectValue placeholder="Elige un rol" /></SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>{ETIQUETA_ROL[r.nombre] ?? r.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {editando && (
              <div className="flex items-center justify-between rounded-xl border p-3">
                <Label htmlFor="u-activo">Usuario activo</Label>
                <Switch id="u-activo" checked={form.activo} onCheckedChange={(v) => setForm({ ...form, activo: v })} />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
              <Button type="submit" disabled={guardando || !form.roleId}>{guardando ? "Guardando…" : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
