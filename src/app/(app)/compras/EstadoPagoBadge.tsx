import { Badge } from "@/components/ui/badge";
import { formatCOP } from "@/lib/money";

export function EstadoPagoBadge({ c }: { c: { estado: string; estadoPago: string; total: number; pagado: number } }) {
  if (c.estado === "ANULADA") return <Badge variant="secondary">Anulada</Badge>;
  if (c.estadoPago === "PAGADA") return <Badge className="tone-success">Pagada</Badge>;
  if (c.estadoPago === "PARCIAL") return <Badge className="tone-warning">Debe {formatCOP(c.total - c.pagado)}</Badge>;
  return <Badge className="tone-danger">Pendiente</Badge>;
}
