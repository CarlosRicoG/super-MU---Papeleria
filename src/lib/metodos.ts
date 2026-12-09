export const METODOS_PAGO = ["EFECTIVO", "TRANSFERENCIA", "TARJETA", "NEQUI", "DAVIPLATA", "OTRO"] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];
/** En una venta también se puede dejar la plata a crédito (fiado): no entra a caja hasta que el cliente abone. */
export const METODOS_VENTA = [...METODOS_PAGO, "FIADO"] as const;

export const ETIQUETA_METODO: Record<string, string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  TARJETA: "Tarjeta",
  NEQUI: "Nequi",
  DAVIPLATA: "Daviplata",
  OTRO: "Otro",
  FIADO: "Fiado",
  DEVOLUCION: "Devolución",
};
