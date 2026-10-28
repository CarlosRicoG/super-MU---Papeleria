"use client";

import { useQDeUrl } from "@/lib/use-q-param";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, MessageCircle, Pencil, Plus, Search, Truck, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { llamarApi } from "@/lib/cliente";
import { enlaceWhatsApp } from "@/lib/contacto";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ProveedorDetalleDialog } from "./ProveedorDetalleDialog";
import { ProveedorDialog } from "./ProveedorDialog";
import type { ProveedorFila, ResumenProveedores } from "./tipos";

const PAGE_SIZE = 15;

export function ProveedoresVista({ resumen }: { resumen: ResumenProveedores }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  useQDeUrl(setQ);
  const [estado, setEstado] = useState("activo");
  const [page, setPage] = useState(1);
  const [datos, setDatos] = useState<{ items: ProveedorFila[]; total: number } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const [formulario, setFormulario] = useState<{ proveedor: ProveedorFila | null } | null>(null);
  const [detalleId, setDetalleId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(
      async () => {
        setCargando(true);
        const p = new URLSearchParams({ estado, page: String(page), pageSize: String(PAGE_SIZE) });
        if (q.trim()) p.set("q", q.trim());
        try {
          const res = await llamarApi(`/api/suppliers?${p}`);
          if (res.ok) setDatos(await res.json());
          else toast.error("No se pudieron cargar los proveedores");
        } catch {
          toast.error("No hay conexión con el servidor");
        } finally {
          setCargando(false);
        }
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [q, estado, page, version]);

  const recargar = () => {
    setVersion((v) => v + 1);
    router.refresh();
  };
  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const tarjetas = [
    { titulo: "Proveedores activos", valor: String(resumen.activos), Icon: Users, tono: "bg-secondary text-primary" },
    { titulo: "Deuda total", valor: formatCOP(resumen.saldoPendiente), Icon: Wallet, tono: "bg-accent/35 text-warning" },
    { titulo: "Con saldo por pagar", valor: String(resumen.proveedoresConSaldo), Icon: Truck, tono: "bg-coral/20 text-destructive" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Proveedores</h1>
          <p className="text-muted-foreground">A quién le compras, cuánto le has comprado y cuánto le debes.</p>
        </div>
        <Button onClick={() => setFormulario({ proveedor: null })}>
          <Plus /> Nuevo proveedor
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {tarjetas.map(({ titulo, valor, Icon, tono }) => (
          <Card key={titulo} className="rounded-2xl">
            <CardContent className="flex items-center gap-4 p-5">
              <div className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tono)}>
                <Icon className="size-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{titulo}</p>
                <p className="truncate font-display text-2xl font-bold">{valor}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Buscar por nombre, empresa, NIT o contacto…"
            className="h-10 bg-card pl-9"
          />
        </div>
        <Select value={estado} onValueChange={(v) => { setEstado(v); setPage(1); }}>
          <SelectTrigger className="w-40 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="activo">Activos</SelectItem>
            <SelectItem value="inactivo">Inactivos</SelectItem>
            <SelectItem value="todos">Todos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm transition-opacity", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proveedor</TableHead>
              <TableHead className="hidden lg:table-cell">Contacto</TableHead>
              <TableHead className="hidden text-right md:table-cell">Productos</TableHead>
              <TableHead className="hidden text-right md:table-cell">Total comprado</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((p) => {
              const wa = enlaceWhatsApp(p.whatsapp ?? p.telefono);
              return (
                <TableRow key={p.id} className={cn("cursor-pointer", !p.activo && "opacity-60")} onClick={() => setDetalleId(p.id)}>
                  <TableCell>
                    <p className="font-medium">{p.nombre}</p>
                    <p className="text-xs text-muted-foreground">{[p.empresa, p.nit].filter(Boolean).join(" · ") || "—"}</p>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <p className="text-sm">{p.contacto ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{p.telefono ?? p.correo ?? ""}</p>
                  </TableCell>
                  <TableCell className="hidden text-right md:table-cell">{p.productos}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground md:table-cell">{formatCOP(p.totalComprado)}</TableCell>
                  <TableCell className="text-right">
                    {!p.activo ? (
                      <Badge variant="secondary">Inactivo</Badge>
                    ) : p.saldoPendiente > 0 ? (
                      <Badge className="bg-accent/35 text-warning hover:bg-accent/35">{formatCOP(p.saldoPendiente)}</Badge>
                    ) : (
                      <Badge className="bg-mint/25 text-success hover:bg-mint/25">Al día</Badge>
                    )}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      {wa && (
                        <Button asChild variant="ghost" size="icon" aria-label={`WhatsApp a ${p.nombre}`}>
                          <a href={wa} target="_blank" rel="noreferrer"><MessageCircle className="text-success" /></a>
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => setFormulario({ proveedor: p })} aria-label={`Editar ${p.nombre}`}>
                        <Pencil />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {datos && total === 0 && (
          <div className="grid place-items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary"><Truck className="size-7" /></div>
            <p className="font-display text-lg font-bold">No hay proveedores para mostrar</p>
            <p className="max-w-sm text-sm text-muted-foreground">Agrega el primero o cambia la búsqueda.</p>
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} {total === 1 ? "proveedor" : "proveedores"}</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Página anterior"><ChevronLeft /></Button>
            <span>Página {page} de {paginas}</span>
            <Button variant="outline" size="icon" disabled={page >= paginas} onClick={() => setPage(page + 1)} aria-label="Página siguiente"><ChevronRight /></Button>
          </div>
        </div>
      )}

      {formulario && (
        <ProveedorDialog key={formulario.proveedor?.id ?? "nuevo"} proveedor={formulario.proveedor} onCerrar={() => setFormulario(null)} onGuardado={recargar} />
      )}
      {detalleId !== null && (
        <ProveedorDetalleDialog
          id={detalleId}
          onCerrar={() => setDetalleId(null)}
          onEditar={(p) => { setDetalleId(null); setFormulario({ proveedor: p }); }}
        />
      )}
    </div>
  );
}
