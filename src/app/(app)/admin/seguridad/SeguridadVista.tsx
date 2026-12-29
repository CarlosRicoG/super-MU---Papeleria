"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockOpen, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { llamarApi } from "@/lib/cliente";
import { fechaHora } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import type { ResumenSeguridad } from "@/modules/seguridad/service";

// Tras pasar por JSON las fechas llegan como texto.
type Resumen = Omit<ResumenSeguridad, "bloqueadas" | "usuarios" | "eventos"> & {
  bloqueadas: { id: number; nombre: string; email: string; bloqueadoHasta: string }[];
  usuarios: { id: number; nombre: string; email: string; activo: boolean; rol: string; ultimoIngreso: string | null }[];
  eventos: { id: number; accion: string; fecha: string; user: { nombre: string } | null }[];
};

const EVENTO: Record<string, string> = {
  LOGIN_FALLIDO: "Intento de ingreso fallido", CUENTA_BLOQUEADA: "Cuenta bloqueada por intentos", PASSWORD_CAMBIADA: "Cambio de contraseña",
  USUARIO_CREADO: "Usuario creado", USUARIO_ACTUALIZADO: "Usuario modificado", RESPALDO_DESCARGADO: "Respaldo descargado",
  SESIONES_CERRADAS: "Sesiones cerradas de emergencia", CUENTA_DESBLOQUEADA: "Cuenta desbloqueada",
};
const GRAVES = new Set(["LOGIN_FALLIDO", "CUENTA_BLOQUEADA", "SESIONES_CERRADAS"]);

export function SeguridadVista({ resumen: r }: { resumen: Resumen }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);

  async function llamar(url: string, cuerpo: object | undefined, ok: string) {
    setOcupado(true);
    try {
      const res = await llamarApi(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo ?? {}) });
      if (!res.ok) return toast.error((await res.json()).error ?? "No se pudo completar");
      toast.success(ok);
      router.refresh();
    } finally {
      setOcupado(false);
    }
  }

  function cerrarTodas() {
    if (!window.confirm("Se cerrará la sesión de TODAS las personas (menos la tuya). Tendrán que volver a entrar. ¿Continuar?")) return;
    void llamar("/api/security/revoke-sessions", undefined, "Sesiones cerradas. Si sospechas de una contraseña, cámbiala ahora");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Seguridad</h1>
        <p className="text-sm text-muted-foreground">Quién intenta entrar, qué cuentas están bloqueadas y un botón de emergencia por si sospechas que alguien tiene acceso.</p>
      </div>

      <div className={cn("flex items-center gap-4 rounded-2xl border-2 p-5", r.alerta ? "border-destructive/50 bg-destructive/5" : "border-success/40 bg-success/5")}>
        {r.alerta ? <ShieldAlert className="size-9 text-destructive" /> : <ShieldCheck className="size-9 text-success" />}
        <div>
          <p className="font-bold">{r.alerta ? "Hay muchos intentos fallidos en la última hora" : "Sin actividad sospechosa en la última hora"}</p>
          <p className="text-sm text-muted-foreground">{r.fallos1h} intentos fallidos en 1 hora · {r.fallos24h} en 24 horas · {r.bloqueadas.length} cuentas bloqueadas ahora</p>
        </div>
        <Button variant="destructive" className="ml-auto" disabled={ocupado} onClick={cerrarTodas}>Cerrar todas las sesiones</Button>
      </div>

      {r.bloqueadas.length > 0 && (
        <Card className="rounded-2xl p-5">
          <h2 className="mb-3 font-bold">Cuentas bloqueadas</h2>
          {r.bloqueadas.map((b) => (
            <div key={b.id} className="flex items-center justify-between border-t py-2 first:border-t-0">
              <div><p className="font-medium">{b.nombre}</p><p className="text-xs text-muted-foreground">{b.email} · hasta {fechaHora(b.bloqueadoHasta)}</p></div>
              <Button size="sm" variant="outline" disabled={ocupado} onClick={() => llamar("/api/security/unlock", { userId: b.id }, "Cuenta desbloqueada")}><LockOpen /> Desbloquear</Button>
            </div>
          ))}
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl p-5">
          <h2 className="mb-3 font-bold">Último ingreso por usuario</h2>
          {r.usuarios.map((u) => (
            <div key={u.id} className="flex items-center justify-between gap-2 border-t py-2 text-sm first:border-t-0">
              <div className="min-w-0"><p className="truncate font-medium">{u.nombre} {!u.activo && <Badge className="tone-danger ml-1">inactivo</Badge>}</p><p className="truncate text-xs text-muted-foreground">{u.rol} · {u.email}</p></div>
              <span className="shrink-0 text-xs text-muted-foreground">{u.ultimoIngreso ? fechaHora(u.ultimoIngreso) : "Nunca"}</span>
            </div>
          ))}
        </Card>
        <Card className="rounded-2xl p-5">
          <h2 className="mb-3 font-bold">Eventos de seguridad recientes</h2>
          {r.eventos.length === 0 && <p className="text-sm text-muted-foreground">Nada registrado todavía.</p>}
          {r.eventos.map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-2 border-t py-2 text-sm first:border-t-0">
              <span className={cn(GRAVES.has(e.accion) && "font-semibold text-destructive")}>{EVENTO[e.accion] ?? e.accion}{e.user ? ` · ${e.user.nombre}` : ""}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{fechaHora(e.fecha)}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
