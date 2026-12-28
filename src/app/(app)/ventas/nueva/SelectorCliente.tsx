"use client";

import { useEffect, useState } from "react";
import { Plus, UserRound, X } from "lucide-react";
import { llamarApi } from "@/lib/cliente";
import { formatCOP } from "@/lib/money";
import { ClienteDetalleDialog } from "../clientes/ClienteDetalleDialog";
import { ClienteDialog } from "../clientes/ClienteDialog";
import type { ClienteFila } from "../clientes/tipos";

export type ClienteElegido = Pick<ClienteFila, "id" | "nombre" | "saldo" | "limiteCredito">;

/** Busca un cliente por nombre, documento o celular (o crea uno al vuelo) para asociarlo a la venta. */
export function SelectorCliente({ valor, onCambio, obligatorio }: { valor: ClienteElegido | null; onCambio: (c: ClienteElegido | null) => void; obligatorio: boolean }) {
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<ClienteFila[]>([]);
  const [nuevo, setNuevo] = useState(false);
  const [cobrando, setCobrando] = useState(false);

  useEffect(() => {
    const texto = q.trim();
    if (texto.length < 2) { setResultados([]); return; }
    let vigente = true;
    const t = setTimeout(async () => {
      try {
        const res = await llamarApi(`/api/customers?estado=activo&pageSize=5&q=${encodeURIComponent(texto)}`);
        if (res.ok && vigente) setResultados((await res.json()).items);
      } catch {}
    }, 200);
    return () => { vigente = false; clearTimeout(t); };
  }, [q]);

  const elegir = (c: ClienteFila) => { onCambio({ id: c.id, nombre: c.nombre, saldo: c.saldo, limiteCredito: c.limiteCredito }); setQ(""); setResultados([]); };

  if (valor) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-sm">
        <UserRound className="size-4 text-primary" />
        <span className="flex-1 truncate font-medium">{valor.nombre}</span>
        {valor.saldo > 0 && <span className="text-xs text-warning">Debe {formatCOP(valor.saldo)}</span>}
        {valor.saldo > 0 && <button type="button" onClick={() => setCobrando(true)} className="rounded-md border border-primary/40 px-2 py-0.5 text-xs font-medium text-primary hover:bg-background">Cobrar deuda</button>}
        <button type="button" onClick={() => onCambio(null)} aria-label="Quitar cliente" className="text-muted-foreground hover:text-destructive"><X className="size-4" /></button>
        {cobrando && (
          <ClienteDetalleDialog
            id={valor.id}
            onCerrar={() => setCobrando(false)}
            onCambio={async () => {
              // el saldo cambió: se vuelve a leer para que el chip y el cupo estén al día
              const res = await llamarApi(`/api/customers/${valor.id}`).catch(() => null);
              if (res?.ok) { const { customer } = await res.json(); onCambio({ id: customer.id, nombre: customer.nombre, saldo: customer.saldo, limiteCredito: customer.limiteCredito }); }
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={obligatorio ? "Cliente a quien se le fía (obligatorio)" : "Cliente (opcional): nombre, documento o celular"}
          aria-label="Buscar cliente"
          className={`h-9 flex-1 rounded-md border bg-background px-3 text-sm ${obligatorio ? "border-warning" : ""}`}
        />
        <button type="button" onClick={() => setNuevo(true)} className="inline-flex h-9 items-center gap-1 rounded-md border px-2 text-xs font-medium hover:bg-secondary"><Plus className="size-3.5" /> Nuevo</button>
      </div>
      {resultados.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-popover shadow-lg">
          {resultados.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => elegir(c)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-secondary">
                <span className="truncate">{c.nombre}</span>
                {c.saldo > 0 && <span className="shrink-0 text-xs text-warning">Debe {formatCOP(c.saldo)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {nuevo && <ClienteDialog cliente={null} onCerrar={() => setNuevo(false)} onGuardado={elegir} />}
    </div>
  );
}
