export type ClienteFila = {
  id: number;
  nombre: string;
  documento: string | null;
  telefono: string | null;
  notas: string | null;
  limiteCredito: number | null;
  activo: boolean;
  fiado: number;
  abonado: number;
  saldo: number;
};

export type ClienteDetalle = ClienteFila & {
  abonos: { id: number; valor: number; metodo: string; nota: string | null; fecha: string; user: { nombre: string } }[];
  ventasFiadas: { id: number; nro: number; fecha: string; total: number; fiado: number }[];
};

export type ResumenClientes = { clientes: number; deudores: number; porCobrar: number };
