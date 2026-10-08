import { Badge } from "@/components/ui/badge";
import { formatCOP } from "@/lib/money";

export function EstadoPagoBadge({ c }: { c: { estado: string; estadoPago: string; total: number; pagado: number } }) {
  if (c.estado === "ANULADA") return <Badge variant="secondary">Anulada</Badge>;
  if (c.estadoPago === "PAGADA") return <Badge className="bg-mint/25 text-success hover:bg-mint/25">Pagada</Badge>;
  if (c.estadoPago === "PARCIAL") return <Badge className="bg-accent/35 text-warning hover:bg-accent/35">Debe {formatCOP(c.total - c.pagado)}</Badge>;
  return <Badge className="bg-coral/25 text-destructive hover:bg-coral/25">Pendiente</Badge>;
}
