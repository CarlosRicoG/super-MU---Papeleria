import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Generador de datos de demostración a gran escala.
 * Simula la operación día por día (compras, ventas, devoluciones, caja, gastos) para que
 * todas las cifras sean coherentes entre sí: el stock es la suma de movimientos, las ventas
 * cuadran con sus pagos y cada cierre de caja cuadra. Determinista por semilla.
 */

export type OpcionesDemo = {
  adminId: number;
  productos?: number;
  proveedores?: number;
  dias?: number;
  ventasPorDia?: number;
  semilla?: number;
  hoy?: Date;
};

export type EstadisticasDemo = {
  categorias: number; proveedores: number; productos: number; ventas: number; itemsVenta: number;
  anuladas: number; devoluciones: number; compras: number; movimientos: number; sesionesCaja: number;
  gastos: number; agotados: number; stockBajo: number; desde: Date; hasta: Date;
};

// ---------- utilidades ----------
function rng(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const redondear = (n: number, paso: number) => Math.round(n / paso) * paso;

// ---------- catálogo base ----------
type Familia = {
  base: string; cat: string; rango: [number, number]; variantes: string[]; marcas: string[];
  unidad?: string; colores?: boolean;
};

const COLORES = ["rojo", "azul", "verde", "amarillo", "negro", "rosado", "naranja", "morado"];

export const CATEGORIAS_EXTRA = ["Papelería fina", "Regalos y detalles", "Aseo y cafetería", "Tecnología", "Material didáctico"];

const FAMILIAS: Familia[] = [
  { base: "Cuaderno cosido", cat: "Cuadernos", rango: [2000, 4500], variantes: ["50 hojas rayado", "100 hojas rayado", "100 hojas cuadriculado", "100 hojas blanco", "200 hojas rayado"], marcas: ["Norma", "Scribe", "Colibrí", "Pamar"] },
  { base: "Cuaderno argollado", cat: "Cuadernos", rango: [6500, 14000], variantes: ["1 materia", "2 materias", "5 materias", "7 materias"], marcas: ["Norma", "Scribe"], colores: true },
  { base: "Libreta", cat: "Cuadernos", rango: [1200, 6000], variantes: ["pequeña", "de bolsillo", "ejecutiva", "con espiral", "tapa dura"], marcas: ["Scribe", "Norma", "Genérico"], colores: true },
  { base: "Lápiz", cat: "Lápices y esferos", rango: [350, 900], variantes: ["HB", "2B", "triangular", "jumbo", "de colores"], marcas: ["Faber-Castell", "Mirado", "Norma", "Staedtler"] },
  { base: "Esfero", cat: "Lápices y esferos", rango: [500, 1500], variantes: ["punta fina", "punta gruesa", "de gel", "retráctil"], marcas: ["Bic", "Pilot", "Paper Mate", "Kilométrico", "Norma"], colores: true },
  { base: "Portaminas", cat: "Lápices y esferos", rango: [3000, 9000], variantes: ["0.5 mm", "0.7 mm", "0.9 mm"], marcas: ["Pentel", "Faber-Castell", "Staedtler"], colores: true },
  { base: "Minas de repuesto", cat: "Lápices y esferos", rango: [1200, 3500], variantes: ["0.5 mm HB", "0.7 mm HB", "0.5 mm 2B"], marcas: ["Pentel", "Staedtler"] },
  { base: "Resma de papel", cat: "Papel y cartulina", rango: [11000, 22000], variantes: ["carta 75 g", "oficio 75 g", "carta 90 g", "carta reciclado"], marcas: ["Reprograf", "Report", "Copy Plus"], unidad: "resma" },
  { base: "Cartulina", cat: "Papel y cartulina", rango: [400, 1500], variantes: ["plana", "corrugada", "iris", "opalina", "kraft"], marcas: ["Propalcote", "Cartones del Valle"], colores: true, unidad: "pliego" },
  { base: "Papel", cat: "Papel y cartulina", rango: [300, 2500], variantes: ["crepé", "seda", "contact transparente", "bond pliego", "celofán", "fantasía"], marcas: ["Colibrí", "Arcoíris", "Genérico"], colores: true, unidad: "pliego" },
  { base: "Colores", cat: "Colores y marcadores", rango: [3500, 14000], variantes: ["x12", "x24", "x36", "triangulares x12", "acuarelables x12"], marcas: ["Faber-Castell", "Crayola", "Mirado", "Norma"], unidad: "caja" },
  { base: "Marcadores", cat: "Colores y marcadores", rango: [5000, 18000], variantes: ["x6 punta fina", "x12 punta fina", "x12 punta gruesa", "permanentes x4", "borrables x4"], marcas: ["Crayola", "Sharpie", "Pelikan", "Pilot"], unidad: "caja" },
  { base: "Resaltador", cat: "Colores y marcadores", rango: [1200, 3500], variantes: ["punta biselada", "pastel", "x4 surtidos"], marcas: ["Stabilo", "Faber-Castell", "Bic"], colores: true },
  { base: "Regla", cat: "Útiles escolares", rango: [600, 4500], variantes: ["de 20 cm", "de 30 cm", "de 50 cm", "flexible 30 cm", "T de dibujo"], marcas: ["Maped", "Pelikan", "Genérico"] },
  { base: "Tijeras", cat: "Útiles escolares", rango: [1500, 9000], variantes: ["escolares", "de oficina 18 cm", "punta roma", "para zurdos"], marcas: ["Maped", "Fiskars", "Genérico"] },
  { base: "Sacapuntas", cat: "Útiles escolares", rango: [400, 3000], variantes: ["metálico", "con depósito", "doble", "eléctrico"], marcas: ["Faber-Castell", "Maped", "Staedtler"] },
  { base: "Borrador", cat: "Útiles escolares", rango: [300, 1800], variantes: ["de nata", "blanco", "de goma", "lápiz-borrador", "miga de pan"], marcas: ["Pelikan", "Faber-Castell", "Staedtler"] },
  { base: "Compás", cat: "Útiles escolares", rango: [2500, 9000], variantes: ["escolar", "de precisión", "con lápiz", "profesional"], marcas: ["Maped", "Pelikan"] },
  { base: "Mochila", cat: "Útiles escolares", rango: [28000, 85000], variantes: ["escolar básica", "con ruedas", "juvenil", "primaria", "para portátil"], marcas: ["Totto", "Andes", "Genérico"], colores: true },
  { base: "Lonchera", cat: "Útiles escolares", rango: [9000, 25000], variantes: ["térmica", "infantil", "sencilla", "con compartimentos"], marcas: ["Genérico", "Andes"], colores: true },
  { base: "Grapadora", cat: "Oficina", rango: [5000, 22000], variantes: ["de escritorio", "mini", "industrial", "de pinza"], marcas: ["Rapid", "Kangaro", "Genérico"] },
  { base: "Grapas", cat: "Oficina", rango: [800, 3500], variantes: ["26/6 x1000", "23/8 x1000", "23/13 x1000"], marcas: ["Rapid", "Kangaro"], unidad: "caja" },
  { base: "Perforadora", cat: "Oficina", rango: [6000, 28000], variantes: ["2 huecos", "3 huecos", "mini", "industrial"], marcas: ["Rapid", "Kangaro"] },
  { base: "Carpeta", cat: "Oficina", rango: [900, 6500], variantes: ["oficio con gancho", "carta con gancho", "plástica A-Z", "colgante", "de acetato", "con caucho"], marcas: ["Legis", "Fólder del Norte", "Genérico"], colores: true },
  { base: "Clips", cat: "Oficina", rango: [500, 2500], variantes: ["pequeños x100", "grandes x50", "mariposa x12", "binder 32 mm x12", "binder 51 mm x12"], marcas: ["Genérico", "Rapid"], unidad: "caja" },
  { base: "Caja de archivo", cat: "Oficina", rango: [3000, 12000], variantes: ["tamaño oficio", "tamaño carta", "x200 archivadora"], marcas: ["Genérico"] },
  { base: "Sobre", cat: "Oficina", rango: [150, 900], variantes: ["carta blanco", "oficio manila", "bolsa 25x35", "bolsa 35x45", "de pago"], marcas: ["Genérico"] },
  { base: "Pegante", cat: "Pegantes y cintas", rango: [1500, 9000], variantes: ["en barra 21 g", "en barra 40 g", "líquido 120 g", "blanco 250 g", "instantáneo", "en barra 8 g"], marcas: ["UHU", "Pegastic", "Colbón", "Pelikan"] },
  { base: "Cinta", cat: "Pegantes y cintas", rango: [1000, 9000], variantes: ["pegante transparente", "pegante gruesa", "de enmascarar 24 mm", "doble faz", "de empaque", "decorativa x6"], marcas: ["3M", "Scotch", "Genérico"] },
  { base: "Silicona", cat: "Pegantes y cintas", rango: [1500, 8000], variantes: ["líquida 60 ml", "líquida 250 ml", "en barra delgada", "en barra gruesa"], marcas: ["Colbón", "Pegatex", "Genérico"] },
  { base: "Témpera", cat: "Arte y manualidades", rango: [1500, 14000], variantes: ["x6 colores", "x12 colores", "blanca 250 ml", "negra 250 ml", "metálica x6"], marcas: ["Pelikan", "Vinci", "Genérico"] },
  { base: "Pincel", cat: "Arte y manualidades", rango: [1000, 7000], variantes: ["N°2", "N°6", "N°10", "plano N°8", "redondo N°4", "set x5"], marcas: ["Vinci", "Genérico"] },
  { base: "Foami", cat: "Arte y manualidades", rango: [500, 2500], variantes: ["tamaño carta", "escarchado", "pliego", "con diseño", "adhesivo"], marcas: ["Genérico"], colores: true },
  { base: "Plastilina", cat: "Arte y manualidades", rango: [1200, 7000], variantes: ["x12 barras", "x6 barras", "moldeable 500 g", "fluorescente x6"], marcas: ["Jovi", "Faber-Castell", "Genérico"] },
  { base: "Lienzo", cat: "Arte y manualidades", rango: [2500, 24000], variantes: ["20x30 cm", "30x40 cm", "40x50 cm", "50x70 cm"], marcas: ["Vinci", "Genérico"] },
  { base: "Bloc", cat: "Papelería fina", rango: [2000, 12000], variantes: ["de dibujo 1/8", "iris 1/8", "mantequilla", "milimetrado", "de notas adhesivas"], marcas: ["Norma", "Canson", "Genérico"] },
  { base: "Agenda", cat: "Papelería fina", rango: [8000, 35000], variantes: ["2026 ejecutiva", "2026 de bolsillo", "2026 semanal", "permanente"], marcas: ["Norma", "Genérico"], colores: true },
  { base: "Tarjeta", cat: "Regalos y detalles", rango: [1200, 6500], variantes: ["de cumpleaños", "de felicitación", "de amor y amistad", "de agradecimiento", "navideña"], marcas: ["Genérico", "Detalles del Sur"] },
  { base: "Bolsa de regalo", cat: "Regalos y detalles", rango: [600, 6000], variantes: ["pequeña", "mediana", "grande", "con diseño", "metalizada"], marcas: ["Genérico"], colores: true },
  { base: "Papel de regalo", cat: "Regalos y detalles", rango: [700, 3500], variantes: ["cumpleaños", "navideño", "liso", "metalizado"], marcas: ["Genérico"], colores: true },
  { base: "Globos", cat: "Regalos y detalles", rango: [1500, 7500], variantes: ["x25 de colores", "x50 metalizados", "número", "x12 látex"], marcas: ["Genérico", "Fiesta Express"], colores: true },
  { base: "Vasos desechables", cat: "Aseo y cafetería", rango: [2000, 9000], variantes: ["x25 de 7 oz", "x50 de 9 oz", "x25 térmicos"], marcas: ["Genérico"] },
  { base: "Servilletas", cat: "Aseo y cafetería", rango: [1500, 5000], variantes: ["x100", "x200 grandes"], marcas: ["Familia", "Genérico"] },
  { base: "Bolsas de basura", cat: "Aseo y cafetería", rango: [1500, 8000], variantes: ["pequeñas x10", "medianas x10", "grandes x10"], marcas: ["Genérico"] },
  { base: "Calculadora", cat: "Tecnología", rango: [6000, 85000], variantes: ["básica 12 dígitos", "científica", "financiera", "de bolsillo"], marcas: ["Casio", "Genérico"] },
  { base: "Memoria USB", cat: "Tecnología", rango: [12000, 45000], variantes: ["16 GB", "32 GB", "64 GB", "128 GB"], marcas: ["Kingston", "Sandisk", "Genérico"] },
  { base: "Audífonos", cat: "Tecnología", rango: [9000, 48000], variantes: ["con cable", "de diadema", "inalámbricos", "de botón"], marcas: ["Genérico", "Philips"], colores: true },
  { base: "Pilas", cat: "Tecnología", rango: [1500, 9000], variantes: ["AA x2", "AAA x2", "9V", "CR2032"], marcas: ["Duracell", "Energizer"] },
  { base: "Mapa", cat: "Material didáctico", rango: [1800, 8000], variantes: ["de Colombia", "mundi", "del sistema solar", "del cuerpo humano"], marcas: ["Genérico"] },
  { base: "Juego didáctico", cat: "Material didáctico", rango: [6000, 38000], variantes: ["de memoria", "rompecabezas 100 piezas", "rompecabezas 500 piezas", "bloques x50", "dominó"], marcas: ["Genérico", "Rodando"] },
];

const NOMBRES_PROVEEDORES = [
  ["Papelera del Centro S.A.S.", "Papelera del Centro"], ["Distribuidora Andina de Útiles", "Andina Útiles"],
  ["Comercial Escolar del Valle", "Escolar del Valle"], ["Importaciones La Plumilla", "La Plumilla"],
  ["Mayorista Todo Papel", "Todo Papel"], ["Distribuciones El Lápiz Feliz", "Lápiz Feliz"],
  ["Suministros de Oficina Capital", "Oficina Capital"], ["Arte y Color Mayoristas", "Arte y Color"],
  ["Grupo Escolar Nacional", "Escolar Nacional"], ["Tecno Papelería Express", "Tecno Express"],
  ["Cartones y Empaques del Sur", "Cartones del Sur"], ["Detalles y Regalos al Por Mayor", "Detalles Mayor"],
  ["Distribuidora La Esquina", "La Esquina"], ["Papeles y Más Ltda.", "Papeles y Más"],
  ["Importadora Escolar Pacífico", "Escolar Pacífico"], ["Comercializadora Rainbow", "Rainbow"],
  ["Surtidora de Papelería Norte", "Surtidora Norte"], ["Librería y Papelería Mayorista", "Librería Mayorista"],
  ["Insumos Gráficos del Oriente", "Gráficos Oriente"], ["Útiles y Juguetes Didácticos", "Didácticos S.A."],
  ["Alianza Comercial de Oficina", "Alianza Oficina"], ["Cadena Escolar Colombiana", "Cadena Escolar"],
  ["Distribuciones Mercurio", "Mercurio"], ["Almacén Mayorista El Ahorro", "El Ahorro"],
  ["Papelería Industrial Cafetera", "Industrial Cafetera"],
];

const CIUDADES = ["Bogotá", "Medellín", "Cali", "Barranquilla", "Bucaramanga", "Pereira", "Manizales", "Cartagena"];
const GASTOS_MENORES: [string, string, number, number][] = [
  ["Transporte de mercancía", "Transporte", 3000, 14000], ["Cafetería y aseo del local", "Aseo y cafetería", 5000, 28000],
  ["Domicilio", "Domicilios", 4000, 12000], ["Mantenimiento menor", "Mantenimiento", 8000, 45000],
  ["Papelería interna", "Papelería interna", 3000, 20000], ["Bolsas y empaques", "Empaques", 6000, 30000],
];
const METODOS_VENTA: [string, number][] = [["EFECTIVO", 55], ["NEQUI", 18], ["TARJETA", 12], ["TRANSFERENCIA", 8], ["DAVIPLATA", 5], ["OTRO", 2]];
const MOTIVOS_AJUSTE = [
  { motivo: "DANADO", obs: "Producto dañado en el local" }, { motivo: "PERDIDO", obs: "Faltante detectado en conteo" },
  { motivo: "CONSUMO_INTERNO", obs: "Consumo interno del negocio" },
];

async function insertar<T>(escribir: (filas: T[]) => Promise<unknown>, filas: T[], tam = 400) {
  for (let i = 0; i < filas.length; i += tam) await escribir(filas.slice(i, i + tam));
}

/** Borra solo datos de negocio (no usuarios, roles ni categorías). */
export async function limpiarNegocio(db: PrismaClient) {
  await db.auditLog.deleteMany({ where: { entidad: { not: "User" } } });
  await db.salePayment.deleteMany();
  await db.saleItem.deleteMany();
  await db.sale.deleteMany();
  await db.cashEntry.deleteMany();
  await db.cashSession.deleteMany();
  await db.purchasePayment.deleteMany();
  await db.purchaseItem.deleteMany();
  await db.purchase.deleteMany();
  await db.inventoryMovement.deleteMany();
  await db.product.deleteMany();
  await db.supplier.deleteMany();
}

export async function generarDemo(db: PrismaClient, o: OpcionesDemo): Promise<EstadisticasDemo> {
  const N = o.productos ?? 2000;
  const NPROV = o.proveedores ?? 25;
  const DIAS = o.dias ?? 150;
  const VENTAS_DIA = o.ventasPorDia ?? 45;
  const hoy = o.hoy ?? new Date();
  const admin = o.adminId;
  const r = rng(o.semilla ?? 20261008);

  const ent = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const peso = <T,>(xs: readonly [T, number][]) => {
    let t = r() * xs.reduce((s, x) => s + x[1], 0);
    for (const [v, p] of xs) if ((t -= p) < 0) return v;
    return xs[xs.length - 1][0];
  };
  const logUniforme = (a: number, b: number) => Math.exp(Math.log(a) + r() * (Math.log(b) - Math.log(a)));
  const barajar = <T,>(xs: T[]) => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs;
  };

  await limpiarNegocio(db);

  // ---------- categorías ----------
  for (const nombre of CATEGORIAS_EXTRA) await db.category.upsert({ where: { nombre }, update: {}, create: { nombre } });
  const categorias = await db.category.findMany();
  const catId = new Map(categorias.map((c) => [c.nombre, c.id]));

  // ---------- proveedores ----------
  const proveedores: Prisma.SupplierCreateManyInput[] = Array.from({ length: NPROV }, (_, i) => {
    const [empresa, nombre] = NOMBRES_PROVEEDORES[i % NOMBRES_PROVEEDORES.length];
    const sufijo = i >= NOMBRES_PROVEEDORES.length ? ` ${Math.floor(i / NOMBRES_PROVEEDORES.length) + 1}` : "";
    const tel = `3${ent(0, 2)}${ent(0, 9)}${String(ent(1000000, 9999999))}`;
    return {
      id: i + 1,
      nombre: nombre + sufijo,
      empresa: empresa + sufijo,
      nit: `${ent(800, 901)}.${ent(100, 999)}.${ent(100, 999)}-${ent(0, 9)}`,
      telefono: tel,
      whatsapp: tel,
      correo: `ventas@${nombre.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "")}${i}.co`,
      direccion: `Cra ${ent(1, 60)} # ${ent(1, 99)}-${ent(1, 99)}, ${pick(CIUDADES)}`,
      contacto: pick(["Andrea", "Camilo", "Diana", "Felipe", "Marcela", "Julián", "Paola", "Sergio"]) + " " + pick(["Gómez", "Ruiz", "Torres", "Vargas", "Moreno", "Castro"]),
      notas: i % 4 === 0 ? "Entrega en 48 horas. Descuento por pronto pago." : null,
    };
  });
  // cada categoría la surten 1 a 3 proveedores
  const surtidores = new Map<number, number[]>();
  for (const c of categorias) surtidores.set(c.id, Array.from({ length: ent(1, Math.min(3, NPROV)) }, () => ent(1, NPROV)));

  // ---------- productos ----------
  type Combo = { f: Familia; variante: string; marca: string; color?: string };
  const combos: Combo[] = [];
  for (const f of FAMILIAS) {
    for (const variante of f.variantes) {
      for (const marca of f.marcas) {
        if (f.colores) for (const color of COLORES) combos.push({ f, variante, marca, color });
        else combos.push({ f, variante, marca });
      }
    }
  }
  barajar(combos);

  const nombre: string[] = [], cat: string[] = [], unidad: string[] = [];
  const compra: number[] = [], venta: number[] = [], minimo: number[] = [], stock: number[] = [], prov: number[] = [];
  const marcaDe: string[] = [];
  for (let i = 0; i < N; i++) {
    const c = combos[i % combos.length];
    const ronda = Math.floor(i / combos.length);
    nombre.push(`${c.f.base} ${c.variante}${c.color ? " " + c.color : ""}${c.marca === "Genérico" ? "" : " " + c.marca}${ronda ? ` (ref. ${ronda + 1})` : ""}`);
    cat.push(c.f.cat);
    marcaDe.push(c.marca);
    unidad.push(c.f.unidad ?? "und");
    const pc = Math.max(100, redondear(logUniforme(c.f.rango[0], c.f.rango[1]), 50));
    const pv = Math.max(pc + 100, redondear(pc * (1.22 + r() * 0.53), 100));
    compra.push(pc);
    venta.push(pv);
    minimo.push(pv < 3000 ? ent(15, 40) : pv < 15000 ? ent(6, 20) : ent(2, 8));
    stock.push(0);
    prov.push(pick(surtidores.get(catId.get(c.f.cat)!)!));
  }

  // popularidad (Zipf): pocos productos concentran la mayoría de las ventas
  const orden = barajar(Array.from({ length: N }, (_, i) => i));
  const popularidad = new Float64Array(N);
  orden.forEach((idx, rango) => (popularidad[idx] = (1 / Math.pow(rango + 5, 0.85)) * (venta[idx] < 5000 ? 1.6 : 1)));
  const acumulado = new Float64Array(N);
  let suma = 0;
  for (let i = 0; i < N; i++) acumulado[i] = suma += popularidad[i];
  const elegirProducto = () => {
    const t = r() * suma;
    let lo = 0, hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (acumulado[mid] < t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  // ---------- acumuladores ----------
  const movimientos: Prisma.InventoryMovementCreateManyInput[] = [];
  const ventas: Prisma.SaleCreateManyInput[] = [];
  const itemsVenta: Prisma.SaleItemCreateManyInput[] = [];
  const pagosVenta: Prisma.SalePaymentCreateManyInput[] = [];
  const sesiones: Prisma.CashSessionCreateManyInput[] = [];
  const entradas: Prisma.CashEntryCreateManyInput[] = [];
  const compras: Prisma.PurchaseCreateManyInput[] = [];
  const itemsCompra: Prisma.PurchaseItemCreateManyInput[] = [];
  const pagosCompra: Prisma.PurchasePaymentCreateManyInput[] = [];
  const auditoria: Prisma.AuditLogCreateManyInput[] = [];

  const mov = (productIdx: number, tipo: "ENTRADA" | "SALIDA", motivo: string, cantidad: number, fecha: Date, extra: Partial<Prisma.InventoryMovementCreateManyInput> = {}) => {
    movimientos.push({ productId: productIdx + 1, tipo, motivo, cantidad, costoUnitario: compra[productIdx], userId: admin, fecha, ...extra });
    stock[productIdx] += tipo === "ENTRADA" ? cantidad : -cantidad;
  };
  const audit = (accion: string, entidad: string, entidadId: number, fecha: Date, detalle: unknown) =>
    auditoria.push({ userId: admin, accion, entidad, entidadId, detalle: JSON.stringify(detalle), fecha });

  // ---------- calendario ----------
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (DIAS - 1));
  const diaN = (i: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
  const en = (d: Date, h: number, m = 0, s = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, s);
  const minutos = (d: Date, min: number) => en(d, Math.floor(min / 60), min % 60, ent(0, 59));

  // inventario inicial (antes de abrir el primer día)
  for (let i = 0; i < N; i++) {
    const inicial = Math.max(minimo[i] * ent(2, 6), 3);
    mov(i, "ENTRADA", "INVENTARIO_INICIAL", inicial, en(diaN(0), 6, 30, ent(0, 59)), { observacion: "Inventario inicial" });
  }

  let nroVenta = 0, idCompra = 0, idSesion = 0, nroFactura = 1000;
  let anuladas = 0, devoluciones = 0, gastos = 0;
  const hoyMin = hoy.getHours() * 60 + hoy.getMinutes();

  for (let d = 0; d < DIAS; d++) {
    const fechaDia = diaN(d);
    const esHoy = d === DIAS - 1;
    const dow = fechaDia.getDay(); // 0 = domingo
    const dia = fechaDia.getDate();
    const limite = esHoy ? hoyMin : 19 * 60 + 30;

    // ----- gastos fijos mensuales (por transferencia, no tocan la caja) -----
    const fijos: [number, string, string, number, number][] = [
      [1, "Arriendo del local", "Arriendo", 1_800_000, 1_800_000], [5, "Servicios públicos", "Servicios", 380_000, 520_000],
      [8, "Internet y telefonía", "Servicios", 125_000, 125_000], [10, "Contador", "Honorarios", 300_000, 300_000],
      [28, "Nómina auxiliar", "Nómina", 1_450_000, 1_450_000],
    ];
    for (const [diaMes, concepto, categoria, a, b] of fijos) {
      if (dia === diaMes) {
        entradas.push({ sessionId: null, tipo: "EGRESO", valor: redondear(ent(a, b), 1000), concepto, categoria, esGasto: true, metodoPago: "TRANSFERENCIA", userId: admin, fecha: en(fechaDia, 9, 15) });
        gastos++;
      }
    }

    if (dow === 0) continue; // domingo cerrado

    // ----- compras a proveedores (cada 3 días, antes de abrir) -----
    if (d > 0 && d % 3 === 0) {
      const bajos = new Map<number, number[]>();
      for (let i = 0; i < N; i++) if (stock[i] <= minimo[i] * 2) (bajos.get(prov[i]) ?? bajos.set(prov[i], []).get(prov[i])!).push(i);
      const candidatos = [...bajos.entries()].filter(([, xs]) => xs.length >= 2).sort((a, b) => b[1].length - a[1].length).slice(0, 4);
      for (const [provId, lista] of candidatos) {
        const fecha = en(fechaDia, 7, ent(20, 50));
        const id = ++idCompra;
        let total = 0;
        for (const i of lista.slice(0, 60)) {
          const cant = Math.max(3, minimo[i] * ent(3, 6));
          const pu = Math.max(100, redondear(compra[i] * (0.97 + r() * 0.08), 50));
          itemsCompra.push({ purchaseId: id, productId: i + 1, cantidad: cant, precioUnitario: pu, subtotal: pu * cant });
          total += pu * cant;
          compra[i] = pu;
          mov(i, "ENTRADA", "COMPRA", cant, fecha, { costoUnitario: pu, refTipo: "Purchase", refId: id });
        }
        const reciente = DIAS - 1 - d <= 7;
        const suerte = r();
        const antigua = DIAS - 1 - d > 25; // lo viejo casi siempre ya se pagó
        const estado = antigua && suerte < 0.93 ? "PAGADA" : reciente ? (suerte < 0.5 ? "PENDIENTE" : suerte < 0.8 ? "PARCIAL" : "PAGADA") : (suerte < 0.62 ? "PAGADA" : suerte < 0.84 ? "PARCIAL" : "PENDIENTE");
        let pagado = 0;
        if (estado === "PAGADA") pagado = total;
        else if (estado === "PARCIAL") pagado = Math.min(total - 1000, Math.max(1000, redondear(total * (0.3 + r() * 0.4), 1000)));
        if (pagado > 0) {
          const finPago = Math.min(hoy.getTime(), en(fechaDia, 15).getTime() + ent(0, 5) * 86_400_000);
          pagosCompra.push({ purchaseId: id, valor: pagado, metodo: peso([["TRANSFERENCIA", 70], ["EFECTIVO", 20], ["OTRO", 10]]), fecha: new Date(finPago), userId: admin });
        }
        compras.push({
          id, supplierId: provId, fecha, nroFactura: `F-${++nroFactura}`, vencimiento: new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 10 + ((id * 7) % 36), 12), total, estadoPago: pagado >= total ? "PAGADA" : pagado > 0 ? "PARCIAL" : "PENDIENTE",
          pagado, estado: "CONFIRMADA", userId: admin, notas: null,
        });
        audit("COMPRA_CONFIRMADA", "Purchase", id, fecha, { proveedor: provId, total });
      }
    }

    // ----- ajustes de inventario ocasionales -----
    if (d % 6 === 2) {
      for (let k = 0; k < ent(1, 3); k++) {
        const i = elegirProducto();
        const cant = ent(1, 4);
        if (stock[i] >= cant + minimo[i]) {
          const a = pick(MOTIVOS_AJUSTE);
          mov(i, "SALIDA", a.motivo, cant, en(fechaDia, 18, ent(0, 40)), { observacion: a.obs });
          audit("AJUSTE_INVENTARIO", "Product", i + 1, en(fechaDia, 18, 40), { motivo: a.motivo, cantidad: cant });
        }
      }
    }

    // ----- caja del día -----
    if (esHoy && hoyMin < 8 * 60) continue;
    const sesionId = ++idSesion;
    const abierta = en(fechaDia, 7, ent(50, 59));
    const montoInicial = pick([100_000, 150_000, 200_000]);
    audit("CAJA_ABIERTA", "CashSession", sesionId, abierta, { montoInicial });
    let efectivoVentas = 0, ingresosCaja = 0, salidasCaja = 0;

    // ----- ventas del día -----
    const factorDia = (dow === 6 ? 1.3 : 1) * ([1, 2, 3, 4, 5, 15, 16, 30, 31].includes(dia) ? 1.25 : 1) * (0.7 + r() * 0.6);
    const nVentas = Math.round(VENTAS_DIA * factorDia * (esHoy ? Math.max(0.1, (hoyMin - 480) / 690) : 1));
    const horas = Array.from({ length: nVentas }, () => {
      const pico = r() < 0.45 ? ent(12 * 60, 14 * 60) : r() < 0.5 ? ent(16 * 60, 18 * 60 + 30) : ent(8 * 60, 19 * 60 + 20);
      return Math.min(pico, limite);
    }).filter((m) => m >= 8 * 60 + 2).sort((a, b) => a - b);

    for (const min of horas) {
      const fecha = minutos(fechaDia, min);
      const nItems = peso([[1, 35], [2, 30], [3, 18], [4, 10], [5, 5], [6, 2]]);
      const elegidos = new Set<number>();
      for (let t = 0; t < nItems * 4 && elegidos.size < nItems; t++) elegidos.add(elegirProducto());
      const lineas: { i: number; cant: number }[] = [];
      for (const i of elegidos) {
        let cant = venta[i] < 2500 ? peso([[1, 50], [2, 25], [3, 12], [4, 8], [5, 5]]) : peso([[1, 85], [2, 12], [3, 3]]);
        cant = Math.min(cant, stock[i]);
        if (cant > 0) lineas.push({ i, cant });
      }
      if (lineas.length === 0) continue;

      const id = ++nroVenta;
      const subtotal = lineas.reduce((s, l) => s + venta[l.i] * l.cant, 0);
      const costo = lineas.reduce((s, l) => s + compra[l.i] * l.cant, 0);
      let descuento = 0;
      const sorteo = r();
      if (sorteo < 0.12) descuento = Math.min(subtotal, redondear((subtotal * pick([5, 10])) / 100, 100));
      else if (sorteo < 0.22) descuento = Math.min(subtotal, pick([100, 200, 300, 500]));
      const total = subtotal - descuento;
      const anulada = r() < 0.012;
      if (anulada) anuladas++;

      ventas.push({ id, nro: id, fecha, userId: admin, subtotal, descuento, total, ganancia: total - costo, estado: anulada ? "ANULADA" : "COMPLETADA", cashSessionId: sesionId });

      const lineasDevolucion: { idx: number; cant: number; precio: number }[] = [];
      const devuelve = !anulada && r() < 0.02;
      const eleccionDev = Math.floor(r() * lineas.length);
      lineas.forEach((l, idx) => {
        const cantDev = devuelve && idx === eleccionDev ? ent(1, l.cant) : 0;
        itemsVenta.push({ saleId: id, productId: l.i + 1, cantidad: l.cant, precioUnitario: venta[l.i], costoUnitario: compra[l.i], subtotal: venta[l.i] * l.cant, cantidadDevuelta: cantDev });
        mov(l.i, "SALIDA", "VENTA", l.cant, fecha, { refTipo: "Sale", refId: id });
        if (anulada) mov(l.i, "ENTRADA", "ANULACION_VENTA", l.cant, new Date(fecha.getTime() + 600_000), { refTipo: "Sale", refId: id, observacion: "Venta anulada" });
        if (cantDev > 0) lineasDevolucion.push({ idx, cant: cantDev, precio: venta[l.i] });
      });

      // pagos (a veces divididos en dos métodos)
      const metodo = peso(METODOS_VENTA);
      if (total >= 2000 && r() < 0.06) {
        const primero = Math.min(total - 100, Math.max(100, redondear(total * (0.3 + r() * 0.4), 100)));
        let segundo = peso(METODOS_VENTA);
        if (segundo === metodo) segundo = metodo === "EFECTIVO" ? "NEQUI" : "EFECTIVO";
        pagosVenta.push({ saleId: id, metodo, valor: primero }, { saleId: id, metodo: segundo, valor: total - primero });
        if (!anulada) efectivoVentas += (metodo === "EFECTIVO" ? primero : 0) + (segundo === "EFECTIVO" ? total - primero : 0);
      } else {
        pagosVenta.push({ saleId: id, metodo, valor: total });
        if (!anulada && metodo === "EFECTIVO") efectivoVentas += total;
      }
      audit(anulada ? "VENTA_ANULADA" : "VENTA_CREADA", "Sale", id, fecha, { nro: id, total });

      for (const dv of lineasDevolucion) {
        const fechaDev = new Date(Math.min(fecha.getTime() + ent(10, 90) * 60_000, en(fechaDia, 19, 25).getTime(), esHoy ? hoy.getTime() : Infinity));
        const lin = lineas[dv.idx];
        if (r() < 0.85) mov(lin.i, "ENTRADA", "DEVOLUCION_CLIENTE", dv.cant, fechaDev, { refTipo: "Sale", refId: id, observacion: "Devolución de cliente" });
        const valor = dv.cant * dv.precio;
        entradas.push({ sessionId: sesionId, tipo: "EGRESO", valor, concepto: `Devolución venta #${id}`, categoria: "Devoluciones", esGasto: false, metodoPago: "EFECTIVO", userId: admin, fecha: fechaDev });
        salidasCaja += valor;
        devoluciones++;
        audit("DEVOLUCION_REGISTRADA", "Sale", id, fechaDev, { cantidad: dv.cant, valor });
      }
    }

    // ----- movimientos de caja del día -----
    if (r() < 0.3) {
      const v = redondear(ent(20_000, 80_000), 1000);
      entradas.push({ sessionId: sesionId, tipo: "INGRESO", valor: v, concepto: "Servicio de fotocopias e impresión", categoria: "Servicios", esGasto: false, metodoPago: "EFECTIVO", userId: admin, fecha: minutos(fechaDia, Math.min(limite, ent(10 * 60, 17 * 60))) });
      ingresosCaja += v;
    }
    for (let g = 0; g < ent(1, 3); g++) {
      const [concepto, categoria, a, b] = pick(GASTOS_MENORES);
      const v = redondear(ent(a, b), 500);
      entradas.push({ sessionId: sesionId, tipo: "EGRESO", valor: v, concepto, categoria, esGasto: true, metodoPago: "EFECTIVO", userId: admin, fecha: minutos(fechaDia, Math.min(limite, ent(9 * 60, 17 * 60))) });
      salidasCaja += v;
      gastos++;
    }
    if (!esHoy && efectivoVentas > 200_000 && r() < 0.6) {
      const v = redondear(efectivoVentas * 0.6, 1000);
      entradas.push({ sessionId: sesionId, tipo: "RETIRO", valor: v, concepto: "Consignación al banco", categoria: "Retiros", esGasto: false, metodoPago: "EFECTIVO", userId: admin, fecha: en(fechaDia, 19, 5) });
      salidasCaja += v;
    }

    if (esHoy) {
      sesiones.push({ id: sesionId, userId: admin, abiertaEn: abierta, cerradaEn: null, montoInicial, efectivoEsperado: null, efectivoContado: null, diferencia: null, estado: "ABIERTA" });
    } else {
      const esperado = montoInicial + efectivoVentas + ingresosCaja - salidasCaja;
      const diff = r() < 0.7 ? 0 : (r() < 0.5 ? -1 : 1) * ent(1, 30) * 100;
      const cerrada = en(fechaDia, 19, ent(30, 45));
      sesiones.push({ id: sesionId, userId: admin, abiertaEn: abierta, cerradaEn: cerrada, montoInicial, efectivoEsperado: esperado, efectivoContado: esperado + diff, diferencia: diff, estado: "CERRADA" });
      audit("CAJA_CERRADA", "CashSession", sesionId, cerrada, { esperado, diferencia: diff });
    }
  }

  // ----- garantizar que haya deuda y alertas de inventario visibles -----
  if (compras.length > 0 && !compras.some((c) => c.estadoPago !== "PAGADA")) {
    const ultima = compras[compras.length - 1];
    const idx = pagosCompra.findIndex((p) => p.purchaseId === ultima.id);
    if (idx >= 0) pagosCompra.splice(idx, 1);
    ultima.pagado = 0;
    ultima.estadoPago = "PENDIENTE";
  }
  const finales = new Date(hoy.getTime() - 60_000);
  const conStock = barajar(Array.from({ length: N }, (_, i) => i).filter((i) => stock[i] > 0));
  for (const i of conStock.slice(0, Math.max(3, Math.round(N * 0.03)))) {
    const a = pick(MOTIVOS_AJUSTE);
    mov(i, "SALIDA", a.motivo, stock[i], finales, { observacion: `${a.obs} (conteo físico)` });
  }
  const paraBajar = conStock.slice(Math.max(3, Math.round(N * 0.03))).filter((i) => stock[i] > minimo[i] + 1);
  for (const i of paraBajar.slice(0, Math.max(4, Math.round(N * 0.06)))) {
    const objetivo = ent(1, minimo[i]);
    mov(i, "SALIDA", "AJUSTE_NEGATIVO", stock[i] - objetivo, finales, { observacion: "Ajuste por conteo físico" });
  }
  const inactivos = new Set(barajar(Array.from({ length: N }, (_, i) => i)).slice(0, Math.round(N * 0.02)));

  // ---------- escritura ----------
  const productosFilas: Prisma.ProductCreateManyInput[] = Array.from({ length: N }, (_, i) => ({
    id: i + 1,
    nombre: nombre[i],
    sku: `${(cat[i].normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3) || "GEN").toUpperCase()}-${String(i + 1).padStart(5, "0")}`,
    barcode: `770${String(1_000_000_000 + i * 37).padStart(10, "0")}`,
    categoryId: catId.get(cat[i])!,
    marca: marcaDe[i],
    tipo: "VENTA",
    precioCompra: compra[i],
    precioVenta: venta[i],
    stockActual: stock[i],
    stockMinimo: minimo[i],
    unidad: unidad[i],
    supplierId: prov[i],
    activo: !inactivos.has(i),
    createdAt: diaN(0),
  }));

  await db.supplier.createMany({ data: proveedores });
  await insertar((f) => db.product.createMany({ data: f }), productosFilas);
  await insertar((f) => db.purchase.createMany({ data: f }), compras);
  await insertar((f) => db.purchaseItem.createMany({ data: f }), itemsCompra);
  await insertar((f) => db.purchasePayment.createMany({ data: f }), pagosCompra);
  await insertar((f) => db.cashSession.createMany({ data: f }), sesiones);
  await insertar((f) => db.sale.createMany({ data: f }), ventas);
  await insertar((f) => db.saleItem.createMany({ data: f }), itemsVenta);
  await insertar((f) => db.salePayment.createMany({ data: f }), pagosVenta);
  await insertar((f) => db.cashEntry.createMany({ data: f }), entradas);
  await insertar((f) => db.inventoryMovement.createMany({ data: f }), movimientos);
  await insertar((f) => db.auditLog.createMany({ data: f }), auditoria);

  const agotados = stock.filter((s) => s <= 0).length;
  const stockBajo = stock.filter((s, i) => s > 0 && s <= minimo[i]).length;
  return {
    categorias: categorias.length, proveedores: proveedores.length, productos: N, ventas: ventas.length, itemsVenta: itemsVenta.length,
    anuladas, devoluciones, compras: compras.length, movimientos: movimientos.length, sesionesCaja: sesiones.length, gastos,
    agotados, stockBajo, desde: diaN(0), hasta: hoy,
  };
}
