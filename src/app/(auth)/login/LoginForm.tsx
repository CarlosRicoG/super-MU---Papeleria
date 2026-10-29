"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallos, setFallos] = useState(0); // cambia la clave del aviso para repetir la sacudida
  const [cargando, setCargando] = useState(false);
  const [listo, setListo] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No se pudo iniciar sesión");
        setFallos((f) => f + 1);
        return;
      }
      setListo(true);
      router.replace("/");
      router.refresh();
    } catch {
      setError("No hay conexión con el servidor");
      setFallos((f) => f + 1);
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">Correo</Label>
        <div className="group relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
          <Input id="email" type="email" autoComplete="username" required autoFocus value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="tucorreo@supermu.com" className="h-12 pl-11 text-base" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <div className="group relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
          <Input id="password" type={verClave ? "text" : "password"} autoComplete="current-password" required value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyUp={(e) => setMayusculas(e.getModifierState("CapsLock"))}
            onBlur={() => setMayusculas(false)}
            placeholder="••••••••" className="h-12 pl-11 pr-12 text-base" />
          <button type="button" onClick={() => setVerClave((v) => !v)} aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-primary">
            {verClave ? <EyeOff className="size-[1.125rem]" /> : <Eye className="size-[1.125rem]" />}
          </button>
        </div>
        {mayusculas && (
          <p className="flex animate-fade-in items-center gap-1.5 text-xs font-medium text-warning">
            <TriangleAlert className="size-3.5" /> Tienes las mayúsculas activadas
          </p>
        )}
      </div>

      {error && (
        <p key={fallos} role="alert" className="flex animate-wiggle items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}

      <Button type="submit" size="lg" disabled={cargando || listo} className="group h-13 w-full text-base">
        {listo ? <CheckCircle2 className="animate-pop" /> : cargando ? <Loader2 className="animate-spin" /> : null}
        {listo ? "¡Bienvenido!" : cargando ? "Entrando…" : <>Entrar <ArrowRight className="transition-transform group-hover:translate-x-1" /></>}
      </Button>
    </form>
  );
}
