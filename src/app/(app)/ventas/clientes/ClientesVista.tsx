"use client";

import { useEffect, useState } from "react";
import { useQDeUrl } from "@/lib/use-q-param";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, HandCoins, Pencil, Plus, Search, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { llamarApi } from "@/lib/cliente";
import { formatCOP } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ClienteDetalleDialog } from "./ClienteDetalleDialog";
import { ClienteDialog } from "./ClienteDialog";
import type { ClienteFila, ResumenClientes } from "./tipos";

const PAGE_SIZE = 15;

export function ClientesVista({ resumen }: { resumen: ResumenClientes }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  useQDeUrl(setQ);
  const [filtro, setFiltro] = useState("activo");
  const [page, setPage] = useState(1);
  const [datos, setDatos] = useState<{ items: ClienteFila[]; total: number } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const [formulario, setFormulario] = useState<{ cliente: ClienteFila | null } | null>(null);
  const [detalleId, setDetalleId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(async () => {
      setCargando(true);
      const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (filtro === "deuda") { p.set("conDeuda", "1"); p.set("estado", "activo"); } else p.set("estado", filtro);
      if (q.trim()) p.set("q", q.trim());
      try {
        const res = await llamarApi(`/api/customers?${p}`);
        if (res.ok) setDatos(await res.json());
        else toast.error("No se pudieron cargar los clientes");
      } catch {
        toast.error("No hay conexión con el servidor");
      } finally {
        setCargando(false);
      }
    }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, filtro, page, version]);

  const recargar = () => { setVersion((v) => v + 1); router.refresh(); };
  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const tarjetas = [
    { titulo: "Clientes", valor: String(resumen.clientes), Icon: Users, tono: "bg-secondary text-primary" },
    { titulo: "Por cobrar", valor: formatCOP(resumen.porCobrar), Icon: HandCoins, tono: "tone-warning" },
    { titulo: "Clientes con deuda", valor: String(resumen.deudores), Icon: UserRound, tono: "tone-danger" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Clientes y fiados</h1>
          <p className="text-muted-foreground">Quién te debe, cuánto, y los abonos que van pagando.</p>
        </div>
        <Button onClick={() => setFormulario({ cliente: null })}><Plus /> Nuevo cliente</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {tarjetas.map(({ titulo, valor, Icon, tono }) => (
          <Card key={titulo} className="rounded-2xl">
            <CardContent className="flex items-center gap-4 p-5">
              <div className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tono)}><Icon className="size-6" /></div>
              <div className="min-w-0">
                <p className="eyebrow">{titulo}</p>
                <p className="num mt-1.5 truncate font-display text-2xl font-bold">{valor}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="barra-filtros">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Buscar por nombre, documento o celular…" className="h-10 bg-card pl-9" />
        </div>
        <Select value={filtro} onValueChange={(v) => { setFiltro(v); setPage(1); }}>
          <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="activo">Activos</SelectItem>
            <SelectItem value="deuda">Con deuda</SelectItem>
            <SelectItem value="inactivo">Inactivos</SelectItem>
            <SelectItem value="todos">Todos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className={cn("tabla-card", cargando && "opacity-60")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead className="hidden md:table-cell">Contacto</TableHead>
              <TableHead className="hidden text-right md:table-cell">Cupo</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos?.items.map((c) => (
              <TableRow key={c.id} className={cn("cursor-pointer", !c.activo && "opacity-60")} onClick={() => setDetalleId(c.id)}>
                <TableCell>
                  <p className="font-medium">{c.nombre}</p>
                  <p className="text-xs text-muted-foreground">{c.documento ?? "—"}</p>
                </TableCell>
                <TableCell className="hidden text-sm md:table-cell">{c.telefono ?? "—"}</TableCell>
                <TableCell className="hidden text-right text-muted-foreground md:table-cell">{c.limiteCredito !== null ? formatCOP(c.limiteCredito) : "Sin tope"}</TableCell>
                <TableCell className="text-right">
                  {!c.activo ? <Badge variant="secondary">Inactivo</Badge> : c.saldo > 0 ? <Badge className="tone-warning">{formatCOP(c.saldo)}</Badge> : <Badge className="tone-success">Al día</Badge>}
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Button variant="ghost" size="icon" onClick={() => setFormulario({ cliente: c })} aria-label={`Editar ${c.nombre}`}><Pencil /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {datos && total === 0 && (
          <div className="grid place-items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary"><Users className="size-7" /></div>
            <p className="font-display text-lg font-bold">No hay clientes para mostrar</p>
            <p className="max-w-sm text-sm text-muted-foreground">Agrega el primero para poder venderle a crédito.</p>
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} {total === 1 ? "cliente" : "clientes"}</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Página anterior"><ChevronLeft /></Button>
            <span>Página {page} de {paginas}</span>
            <Button variant="outline" size="icon" disabled={page >= paginas} onClick={() => setPage(page + 1)} aria-label="Página siguiente"><ChevronRight /></Button>
          </div>
        </div>
      )}

      {formulario && <ClienteDialog key={formulario.cliente?.id ?? "nuevo"} cliente={formulario.cliente} onCerrar={() => setFormulario(null)} onGuardado={recargar} />}
      {detalleId !== null && (
        <ClienteDetalleDialog id={detalleId} onCerrar={() => setDetalleId(null)} onCambio={recargar} onEditar={(c) => { setDetalleId(null); setFormulario({ cliente: c }); }} />
      )}
    </div>
  );
}
