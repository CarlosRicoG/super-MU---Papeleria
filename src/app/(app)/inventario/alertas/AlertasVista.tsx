"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronDown, ClipboardCopy, FileText, MessageCircle, PackageX, ShoppingCart, Truck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { enlaceWhatsApp } from "@/lib/contacto";
import { formatCOP } from "@/lib/money";
import { textoPedido } from "@/lib/pedido";
import { cn } from "@/lib/utils";
import type { alertasReposicion } from "@/modules/inventario/service";

type Datos = Awaited<ReturnType<typeof alertasReposicion>>;
type Grupo = Datos["grupos"][number];

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success("Pedido copiado: pégalo donde quieras");
  } catch {
    toast.error("No se pudo copiar. Selecciona el texto manualmente.");
  }
}

function GrupoCard({ g, abiertoInicial }: { g: Grupo; abiertoInicial: boolean }) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  const texto = textoPedido({ proveedor: g.proveedor, productos: g.productos });
  const wa = g.proveedor ? enlaceWhatsApp(g.proveedor.whatsapp ?? g.proveedor.telefono, texto) : null;

  return (
    <Card className="overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <button type="button" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <div className={cn("grid size-11 shrink-0 place-items-center rounded-xl", g.proveedor ? "bg-secondary text-primary" : "bg-muted text-muted-foreground")}>
            <Truck className="size-5" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-bold">{g.proveedor?.nombre ?? "Sin proveedor asignado"}</h3>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {g.agotados > 0 && <Badge className="bg-coral/25 text-destructive hover:bg-coral/25">{g.agotados} agotados</Badge>}
              {g.bajos > 0 && <Badge className="bg-accent/35 text-warning hover:bg-accent/35">{g.bajos} con stock bajo</Badge>}
              {g.proveedor?.contacto && <span className="text-xs text-muted-foreground">Contacto: {g.proveedor.contacto}</span>}
            </div>
          </div>
          <ChevronDown className={cn("ml-auto size-5 shrink-0 text-muted-foreground transition-transform", abierto && "rotate-180")} />
        </button>
        <div className="flex items-center gap-2">
          <div className="mr-1 hidden text-right sm:block">
            <p className="text-xs text-muted-foreground">Inversión estimada</p>
            <p className="font-display text-lg font-bold">{formatCOP(g.totalEstimado)}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => copiar(texto)}>
            <ClipboardCopy /> Copiar pedido
          </Button>
          {g.proveedor && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/compras/nueva?supplierId=${g.proveedor.id}&p=${g.productos.map((p) => `${p.id}:${p.sugerido}`).join(",")}`}><ShoppingCart /> Crear compra</Link>
            </Button>
          )}
          {g.proveedor && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/orden-compra?supplierId=${g.proveedor.id}`} target="_blank"><FileText /> Orden de compra</Link>
            </Button>
          )}
          {wa && (
            <Button asChild size="sm" className="bg-success text-white hover:bg-success/90">
              <a href={wa} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
            </Button>
          )}
        </div>
      </div>

      {abierto && (
        <div className="border-t">
          {!g.proveedor && (
            <p className="bg-muted/60 px-5 py-2.5 text-xs text-muted-foreground">
              Asigna un proveedor a estos productos (editándolos) para que sus pedidos queden agrupados por proveedor.
            </p>
          )}
          <div className="divide-y">
            {g.productos.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3 text-sm sm:px-5">
                <span className={cn("size-2.5 shrink-0 rounded-full", p.estado === "AGOTADO" ? "bg-coral" : "bg-accent")} title={p.estado === "AGOTADO" ? "Agotado" : "Stock bajo"} />
                <div className="min-w-0 flex-1">
                  <Link href={`/inventario/movimientos?productId=${p.id}`} className="block truncate font-medium hover:text-primary hover:underline">{p.nombre}</Link>
                  <p className="text-xs text-muted-foreground">
                    Tienes <b className={p.estado === "AGOTADO" ? "text-destructive" : "text-foreground"}>{p.stockActual}</b> de {p.stockMinimo} mínimo
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">Pedir {p.sugerido} <span className="text-xs font-normal text-muted-foreground">{p.unidad}</span></p>
                  <p className="text-xs text-muted-foreground">{formatCOP(p.costoEstimado)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export function AlertasVista({ datos }: { datos: Datos }) {
  const { resumen, grupos } = datos;
  const inversion = grupos.reduce((s, g) => s + g.totalEstimado, 0);
  const tarjetas = [
    { titulo: "Agotados", valor: String(resumen.agotados), Icon: PackageX, tono: "bg-coral/20 text-destructive" },
    { titulo: "Stock bajo", valor: String(resumen.bajos), Icon: AlertTriangle, tono: "bg-accent/35 text-warning" },
    { titulo: "Proveedores a contactar", valor: String(resumen.proveedores), Icon: Truck, tono: "bg-secondary text-primary" },
    { titulo: "Inversión estimada", valor: formatCOP(inversion), Icon: Wallet, tono: "bg-mint/25 text-success" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Alertas de reposición</h1>
        <p className="text-muted-foreground">Qué comprar, a quién y cuánto. La cantidad sugerida llena hasta 3 veces el stock mínimo.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tarjetas.map(({ titulo, valor, Icon, tono }) => (
          <Card key={titulo} className="rounded-2xl">
            <CardContent className="flex items-center gap-4 p-5">
              <div className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tono)}><Icon className="size-6" /></div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{titulo}</p>
                <p className="truncate font-display text-2xl font-bold">{valor}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {grupos.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="grid place-items-center gap-2 px-6 py-16 text-center">
            <div className="grid size-16 place-items-center rounded-2xl bg-mint/25 text-success"><CheckCircle2 className="size-8" /></div>
            <p className="font-display text-xl font-bold">¡Todo bien surtido!</p>
            <p className="max-w-sm text-sm text-muted-foreground">Ningún producto está por debajo de su stock mínimo.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {grupos.map((g, i) => (
            <GrupoCard key={g.proveedor?.id ?? "sin-proveedor"} g={g} abiertoInicial={i < 2} />
          ))}
        </div>
      )}
    </div>
  );
}
