import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { enlaceWhatsApp } from "@/lib/contacto";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Cobranza } from "@/modules/clientes/cobranza";

export function CobranzaVista({ datos }: { datos: Cobranza }) {
  const tarjetas = [
    { titulo: "Al día (hasta 30 días)", valor: datos.tramos.corriente, clase: "" },
    { titulo: "De 31 a 60 días", valor: datos.tramos.dias31a60, clase: "text-warning" },
    { titulo: "Más de 60 días", valor: datos.tramos.mas60, clase: "text-destructive" },
  ];
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Cobranza</h1>
        <p className="text-sm text-muted-foreground">Quién te debe y desde hace cuánto. Los abonos se descuentan primero de las deudas más viejas. Empieza por los de arriba.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="rounded-2xl p-5"><p className="text-xs text-muted-foreground">Total por cobrar</p><p className="font-display text-2xl font-bold">{formatCOP(datos.total)}</p></Card>
        {tarjetas.map((t) => (
          <Card key={t.titulo} className="rounded-2xl p-5"><p className="text-xs text-muted-foreground">{t.titulo}</p><p className={cn("font-display text-2xl font-bold", t.clase)}>{formatCOP(t.valor)}</p></Card>
        ))}
      </div>

      <Card className="overflow-hidden rounded-2xl">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr><th className="p-3">Cliente</th><th className="p-3 text-right">Saldo</th><th className="p-3 text-right">Deuda más vieja</th><th className="p-3 text-right">+60 días</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {datos.filas.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Nadie te debe nada. 🎉</td></tr>}
            {datos.filas.map((f) => {
              const wa = enlaceWhatsApp(f.telefono, `Hola ${f.nombre.split(" ")[0]}, te escribimos de la papelería. Te recordamos que tienes un saldo pendiente de ${formatCOP(f.saldo)}. ¡Gracias!`);
              return (
                <tr key={f.id} className="border-t">
                  <td className="p-3 font-medium">{f.nombre}</td>
                  <td className="p-3 text-right font-semibold tabular-nums">{formatCOP(f.saldo)}</td>
                  <td className="p-3 text-right"><Badge className={f.diasMasAntigua > 60 ? "tone-danger" : f.diasMasAntigua > 30 ? "tone-warning" : ""}>{f.diasMasAntigua} días</Badge></td>
                  <td className={cn("p-3 text-right tabular-nums", f.tramos.mas60 > 0 && "text-destructive")}>{f.tramos.mas60 > 0 ? formatCOP(f.tramos.mas60) : "—"}</td>
                  <td className="flex justify-end gap-2 p-3">
                    {wa ? <a href={wa} target="_blank" rel="noreferrer" aria-label={`Recordar a ${f.nombre} por WhatsApp`} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"><MessageCircle className="size-4 text-success" /> Recordar</a> : <span className="px-2 text-xs text-muted-foreground">Sin celular</span>}
                    <Link href={`/ventas/clientes?q=${encodeURIComponent(f.nombre)}`} className="inline-flex items-center rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted">Cobrar</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
