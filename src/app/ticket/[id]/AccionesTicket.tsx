"use client";

import { useEffect } from "react";
import { Printer, X } from "lucide-react";

export function AccionesTicket({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, [auto]);

  return (
    <div className="mx-auto mb-4 flex w-[80mm] gap-2 print:hidden">
      <button type="button" onClick={() => window.print()} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800">
        <Printer className="size-4" /> Imprimir
      </button>
      <button type="button" onClick={() => window.close()} className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-100">
        <X className="size-4" /> Cerrar
      </button>
    </div>
  );
}
