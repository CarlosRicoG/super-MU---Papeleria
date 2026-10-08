"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Paginacion({
  page, total, pageSize, onPage, singular, plural,
}: {
  page: number;
  total: number;
  pageSize: number;
  onPage: (p: number) => void;
  singular: string;
  plural: string;
}) {
  if (total === 0) return null;
  const paginas = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between text-sm text-muted-foreground">
      <span>{total.toLocaleString("es-CO")} {total === 1 ? singular : plural}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior"><ChevronLeft /></Button>
        <span>Página {page.toLocaleString("es-CO")} de {paginas.toLocaleString("es-CO")}</span>
        <Button variant="outline" size="icon" disabled={page >= paginas} onClick={() => onPage(page + 1)} aria-label="Página siguiente"><ChevronRight /></Button>
      </div>
    </div>
  );
}
