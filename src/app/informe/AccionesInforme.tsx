"use client";

import { Printer } from "lucide-react";

export function AccionesInforme() {
  return (
    <div className="mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 print:hidden">
      <button type="button" onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800">
        <Printer className="size-4" /> Imprimir o guardar PDF
      </button>
    </div>
  );
}
