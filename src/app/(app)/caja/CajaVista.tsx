"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, Banknote, Calculator, CheckCircle2, Landmark, Loader2, LockKeyhole, Plus, Receipt, ShoppingBag, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EstadoVacio } from "@/components/comunes/EstadoVacio";
import { TarjetaCifra } from "@/components/comunes/TarjetaCifra";
import { llamarApi } from "@/lib/cliente";
import { DENOMINACIONES, totalConteo, type Conteo } from "@/lib/denominaciones";
import { fechaHora } from "@/lib/fechas";
import { ETIQUETA_METODO } from "@/lib/metodos";
import { formatCOP } from "@/lib/money";
import { useLista } from "@/lib/use-lista";
import { cn } from "@/lib/utils";
import { GastoDialog } from "./gastos/GastoDialog";

export type ResumenCaja = {
  ventas: number; efectivoVentas: number; ingresos: number; egresos: number; retiros: number; efectivoEsperado: number;
  ventasPorMetodo: { metodo: string; total: number }[];
};
type Entrada = { id: number; tipo: string; valor: number; concepto: string; categoria: string | null; esGasto: boolean; metodoPago: string; fecha: string };
type Actual = { session: { id: number; montoInicial: number; abiertaEn: string; entries: Entrada[] } | null; resumen: ResumenCaja | null };

const ETIQUETA_TIPO: Record<string, string> = { INGRESO: "Ingreso", EGRESO: "Egreso", RETIRO: "Retiro" };

function DiferenciaBadge({ diferencia }: { diferencia: number }) {
  if (diferencia === 0) return <Badge className="tone-success">Cuadra exacto</Badge>;
  return diferencia > 0
    ? <Badge className="tone-warning">Sobran {formatCOP(diferencia)}</Badge>
    : <Badge className="tone-danger">Faltan {formatCOP(-diferencia)}</Badge>;
}
export { DiferenciaBadge };

export function CajaVista({ puedeGastos }: { puedeGastos: boolean }) {
  const { datos, cargando, recargar } = useLista<Actual>("/api/cash/current");
  const [monto, setMonto] = useState("");
  const [abriendo, setAbriendo] = useState(false);
  const [dialogo, setDialogo] = useState<"movimiento" | "cierre" | "gasto" | null>(null);
  const [cierre, setCierre] = useState<{ esperado: number; contado: number; diferencia: number; porMetodo: { metodo: string; total: number }[] } | null>(null);

  async function abrir(e: React.FormEvent) {
    e.preventDefault();
    setAbriendo(true);
    try {
      const res = await llamarApi("/api/cash/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ montoInicial: Number(monto || 0) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo abrir la caja");
      toast.success("Caja abierta. ¡Buen turno!");
      setCierre(null);
      setMonto("");
      recargar();
    } finally {
      setAbriendo(false);
    }
  }

  if (!datos) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="size-8 animate-spin text-primary" /></div>;
  const { session, resumen } = datos;

  // ---------- sin caja abierta ----------
  if (!session || !resumen) {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <div>
          <h1 className="page-title">Caja</h1>
          <p className="text-muted-foreground">Controla el efectivo del turno: lo que entra, lo que sale y que al final cuadre.</p>
        </div>
        {cierre && (
          <Card className="rounded-2xl border-mint/40 bg-mint/10">
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="size-8 text-success" />
                <div>
                  <p className="font-display text-lg font-bold">Caja cerrada</p>
                  <p className="text-sm text-muted-foreground">Esperabas {formatCOP(cierre.esperado)} y contaste {formatCOP(cierre.contado)}.</p>
                </div>
                <div className="ml-auto"><DiferenciaBadge diferencia={cierre.diferencia} /></div>
              </div>
              {cierre.porMetodo.length > 0 && (
                <ul className="divide-y rounded-xl bg-card text-sm">
                  {cierre.porMetodo.map((m) => (
                    <li key={m.metodo} className="flex justify-between px-3 py-2"><span>{ETIQUETA_METODO[m.metodo] ?? m.metodo}</span><b>{formatCOP(m.total)}</b></li>
                  ))}
                </ul>
              )}
              <Link href="/caja/cierres" className="text-sm font-semibold text-primary hover:underline">Ver historial de cierres</Link>
            </CardContent>
          </Card>
        )}
        <Card className="overflow-hidden rounded-3xl">
          <div className="relative isolate overflow-hidden bg-brand p-6 text-white"><div className="absolute -right-8 -top-8 -z-10 size-32 animate-blob bg-accent/30 blur-2xl" />
            <LockKeyhole className="size-9 text-accent" />
            <h2 className="mt-3 text-2xl font-bold">La caja está cerrada</h2>
            <p className="mt-1 text-sm text-white/80">Ábrela con el efectivo con el que empiezas el turno para poder vender.</p>
          </div>
          <CardContent className="p-6">
            <form onSubmit={abrir} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="monto-inicial">Efectivo inicial en el cajón</Label>
                <Input id="monto-inicial" type="number" min={0} step={1} autoFocus value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="0" className="h-12 text-lg" />
              </div>
              <Button type="submit" disabled={abriendo} variant="accent" size="lg" className="h-12 w-full font-bold">
                {abriendo && <Loader2 className="animate-spin" />} Abrir caja
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ---------- caja abierta ----------
  const tarjetas = [
    { titulo: "Efectivo esperado", valor: formatCOP(resumen.efectivoEsperado), detalle: `Empezaste con ${formatCOP(session.montoInicial)}`, Icon: Wallet, tono: "tone-warning" },
    { titulo: "Ventas en efectivo", valor: formatCOP(resumen.efectivoVentas), detalle: `${resumen.ventas} ventas en el turno`, Icon: ShoppingBag, tono: "tone-success" },
    { titulo: "Ingresos", valor: formatCOP(resumen.ingresos), Icon: ArrowDownCircle, tono: "bg-secondary text-primary" },
    { titulo: "Egresos y retiros", valor: formatCOP(resumen.egresos + resumen.retiros), detalle: `${formatCOP(resumen.egresos)} egresos · ${formatCOP(resumen.retiros)} retiros`, Icon: ArrowUpCircle, tono: "tone-danger" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold">Caja <Badge className="tone-success">Abierta</Badge></h1>
          <p className="text-muted-foreground">Turno abierto desde {fechaHora(session.abiertaEn)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {puedeGastos && <Button variant="outline" onClick={() => setDialogo("gasto")}><Receipt /> Registrar gasto</Button>}
          <Button variant="outline" onClick={() => setDialogo("movimiento")}><Plus /> Ingreso / retiro</Button>
          <Button onClick={() => setDialogo("cierre")} variant="accent"><LockKeyhole /> Cerrar caja</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tarjetas.map((t) => <TarjetaCifra key={t.titulo} {...t} />)}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="rounded-2xl lg:col-span-2">
          <CardContent className="p-0">
            <div className="border-b px-5 py-4"><h3 className="font-bold">Movimientos del turno</h3></div>
            {session.entries.length === 0 ? (
              <EstadoVacio Icon={Banknote} titulo="Aún no hay movimientos" texto="Los ingresos, egresos, retiros y gastos en efectivo aparecerán aquí." />
            ) : (
              <ul className={cn("divide-y", cargando && "opacity-60")}>
                {session.entries.map((m) => {
                  const entra = m.tipo === "INGRESO";
                  const efectivo = m.metodoPago === "EFECTIVO";
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", entra ? "tone-success" : "tone-danger")}>
                        {entra ? <ArrowDownCircle className="size-5" /> : m.tipo === "RETIRO" ? <Landmark className="size-5" /> : <ArrowUpCircle className="size-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{m.concepto}</p>
                        <p className="text-xs text-muted-foreground">
                          {fechaHora(m.fecha)} · {m.esGasto ? `Gasto${m.categoria ? ` · ${m.categoria}` : ""}` : (m.categoria ?? ETIQUETA_TIPO[m.tipo])}
                          {!efectivo && ` · ${ETIQUETA_METODO[m.metodoPago] ?? m.metodoPago}`}
                        </p>
                      </div>
                      <b className={entra ? "text-success" : "text-destructive"}>{entra ? "+" : "−"}{formatCOP(m.valor)}</b>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardContent className="p-5">
            <h3 className="mb-4 font-bold">Ventas del turno por método</h3>
            {resumen.ventasPorMetodo.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no hay ventas en este turno.</p>
            ) : (
              <ul className="space-y-3">
                {resumen.ventasPorMetodo.map((m) => (
                  <li key={m.metodo} className="flex items-center justify-between text-sm">
                    <span>{ETIQUETA_METODO[m.metodo] ?? m.metodo}</span>
                    <b>{formatCOP(m.total)}</b>
                  </li>
                ))}
                <li className="flex items-center justify-between border-t pt-3 font-bold">
                  <span>Total vendido</span>
                  <span>{formatCOP(resumen.ventasPorMetodo.reduce((s, m) => s + m.total, 0))}</span>
                </li>
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {dialogo === "movimiento" && <MovimientoDialog onCerrar={() => setDialogo(null)} onHecho={recargar} />}
      {dialogo === "gasto" && <GastoDialog onCerrar={() => setDialogo(null)} onGuardado={recargar} />}
      {dialogo === "cierre" && (
        <CierreDialog
          esperado={resumen.efectivoEsperado}
          onCerrar={() => setDialogo(null)}
          onCerrada={(c) => {
            setCierre({ ...c, porMetodo: resumen.ventasPorMetodo });
            recargar();
          }}
        />
      )}
    </div>
  );
}

function MovimientoDialog({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: () => void }) {
  const [tipo, setTipo] = useState("INGRESO");
  const [valor, setValor] = useState("");
  const [concepto, setConcepto] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await llamarApi("/api/cash/movement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, valor: Number(valor), concepto }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo registrar el movimiento");
      toast.success("Movimiento registrado");
      onHecho();
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Ingreso, egreso o retiro</DialogTitle>
            <DialogDescription>Solo movimientos en efectivo. Los gastos se registran con &quot;Registrar gasto&quot;.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="INGRESO">Ingreso (entra efectivo)</SelectItem>
                <SelectItem value="EGRESO">Egreso (sale efectivo)</SelectItem>
                <SelectItem value="RETIRO">Retiro (consignación o retiro del dueño)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mv-valor">Valor</Label>
            <Input id="mv-valor" type="number" min={1} step={1} required autoFocus value={valor} onChange={(e) => setValor(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mv-concepto">Concepto</Label>
            <Input id="mv-concepto" required minLength={3} maxLength={120} value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej.: fotocopias, consignación al banco…" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Registrar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CierreDialog({ esperado, onCerrar, onCerrada }: { esperado: number; onCerrar: () => void; onCerrada: (c: { esperado: number; contado: number; diferencia: number }) => void }) {
  const [contado, setContado] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [porDenominacion, setPorDenominacion] = useState(false);
  const [conteo, setConteo] = useState<Conteo>({});
  const n = Number(contado);
  const diferencia = contado === "" ? null : n - esperado;

  /** Cada cambio en el conteo actualiza el total que se enviará, así no hay que sumar a mano. */
  function cambiarConteo(valor: number, texto: string) {
    const siguiente = { ...conteo, [valor]: texto === "" ? 0 : Number(texto) };
    setConteo(siguiente);
    setContado(String(totalConteo(siguiente)));
  }

  async function cerrar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await llamarApi("/api/cash/close", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ efectivoContado: n }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return void toast.error(data.error ?? "No se pudo cerrar la caja");
      toast.success("Caja cerrada");
      onCerrada({ esperado: data.session.efectivoEsperado, contado: data.session.efectivoContado, diferencia: data.session.diferencia });
      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <form onSubmit={cerrar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Cerrar caja</DialogTitle>
            <DialogDescription>Cuenta el efectivo que hay en el cajón y escríbelo. El sistema compara con lo que debería haber.</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl bg-secondary p-4 text-center">
            <p className="text-sm text-muted-foreground">Debería haber</p>
            <p className="font-display text-3xl font-bold">{formatCOP(esperado)}</p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="ci-contado">Efectivo contado</Label>
              <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-primary" onClick={() => setPorDenominacion((v) => !v)}>
                <Calculator className="size-4" /> {porDenominacion ? "Escribir el total" : "Contar billetes y monedas"}
              </Button>
            </div>
            {porDenominacion ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {DENOMINACIONES.map((d, i) => (
                    <label key={d.valor} className="flex items-center gap-2 text-sm">
                      <span className="num w-20 shrink-0 font-semibold">{formatCOP(d.valor)}</span>
                      <span className="text-muted-foreground">×</span>
                      <Input
                        type="number" min={0} step={1} inputMode="numeric" placeholder="0" aria-label={`Cantidad de ${d.tipo}s de ${formatCOP(d.valor)}`}
                        autoFocus={i === 0} value={conteo[d.valor] ?? ""} onChange={(e) => cambiarConteo(d.valor, e.target.value)}
                        className="h-9 w-full min-w-0 text-right"
                      />
                    </label>
                  ))}
                </div>
                <p className="rounded-xl bg-accent/30 px-4 py-2 text-center text-sm">Total contado <b className="num font-display text-lg">{formatCOP(totalConteo(conteo))}</b></p>
              </div>
            ) : (
              <Input id="ci-contado" type="number" min={0} step={1} required autoFocus value={contado} onChange={(e) => setContado(e.target.value)} className="h-12 text-lg" />
            )}
          </div>
          {diferencia !== null && <div className="flex justify-center"><DiferenciaBadge diferencia={diferencia} /></div>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando || contado === ""}>{guardando ? "Cerrando…" : "Cerrar caja"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
