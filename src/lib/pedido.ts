type Linea = { nombre: string; sugerido: number; unidad: string };
type Grupo = { proveedor: { nombre: string; contacto: string | null } | null; productos: Linea[] };

/** Texto listo para copiar o mandar por WhatsApp con lo que hay que reponer. */
export function textoPedido(g: Grupo): string {
  const lineas = g.productos.map((p) => `• ${p.sugerido} ${p.unidad} — ${p.nombre}`).join("\n");
  if (!g.proveedor) return `Lista de compras — Super MU\n\n${lineas}\n`;
  const saludo = g.proveedor.contacto ?? g.proveedor.nombre;
  return `Hola ${saludo}, buen día. Te escribimos de Super MU para hacerte este pedido a ${g.proveedor.nombre}:\n\n${lineas}\n\n¡Gracias!`;
}
