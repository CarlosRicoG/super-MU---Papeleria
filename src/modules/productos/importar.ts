import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { parsearCsv } from "./csv";
import { crearProductoSchema } from "./schema";
import { crearProducto } from "./service";

const MAX_FILAS = 5000;

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/[\s-]+/g, "_");

const ALIAS: Record<string, string> = {
  codigo_de_barras: "barcode",
  codigo_barras: "barcode",
  stock_inicial: "stock",
  minimo: "stock_minimo",
  costo: "precio_compra",
  precio: "precio_venta",
};

const clave = (categoryId: number, nombre: string) => `${categoryId}|${nombre.trim().toLowerCase()}`;
const nombreCat = (n: string) => n.trim().toLowerCase();

/** "15000", "$ 15.000", "1,500" -> entero. Vacío -> undefined. Decimales -> error. */
function leerMonto(valor: string, etiqueta: string): number | undefined {
  const t = valor.replace(/[$\s]/g, "");
  if (!t) return undefined;
  if (!/^\d+$/.test(t) && !/^\d{1,3}([.,]\d{3})+$/.test(t)) {
    throw new Error(`${etiqueta} no es un número entero válido ("${valor.trim()}")`);
  }
  return Number(t.replace(/[.,]/g, ""));
}

export type ResultadoImportacion = {
  creados: number;
  omitidos: number;
  errores: { fila: number; mensaje: string }[];
};

export async function importarProductos(actorId: number, texto: string): Promise<ResultadoImportacion> {
  const filas = parsearCsv(texto);
  if (filas.length === 0) throw new ApiError(400, "El archivo está vacío");

  const columnas = filas[0].celdas.map((h) => {
    const n = normalizar(h);
    return ALIAS[n] ?? n;
  });
  const faltan = ["nombre", "categoria"].filter((c) => !columnas.includes(c));
  if (faltan.length) throw new ApiError(400, `Faltan columnas obligatorias: ${faltan.join(", ")}`);
  const datos = filas.slice(1);
  if (datos.length === 0) throw new ApiError(400, "El archivo no tiene productos");
  if (datos.length > MAX_FILAS) throw new ApiError(400, `Máximo ${MAX_FILAS} productos por archivo`);

  const indice = new Map(columnas.map((c, i) => [c, i]));
  const campo = (celdas: string[], nombre: string) => {
    const i = indice.get(nombre);
    return i === undefined ? "" : (celdas[i] ?? "").trim();
  };

  const categorias = new Map((await db.category.findMany()).map((c) => [nombreCat(c.nombre), c]));
  const existentes = new Set((await db.product.findMany({ select: { categoryId: true, nombre: true } })).map((p) => clave(p.categoryId, p.nombre)));

  const resultado: ResultadoImportacion = { creados: 0, omitidos: 0, errores: [] };

  for (const { fila, celdas } of datos) {
    try {
      const entrada = {
        nombre: campo(celdas, "nombre"),
        categoryId: 1, // se reemplaza al resolver la categoría
        sku: campo(celdas, "sku"),
        barcode: campo(celdas, "barcode"),
        marca: campo(celdas, "marca"),
        tipo: campo(celdas, "tipo").toUpperCase() || undefined,
        precioCompra: leerMonto(campo(celdas, "precio_compra"), "El precio de compra"),
        precioVenta: leerMonto(campo(celdas, "precio_venta"), "El precio de venta"),
        stockInicial: leerMonto(campo(celdas, "stock"), "El stock"),
        stockMinimo: leerMonto(campo(celdas, "stock_minimo"), "El stock mínimo"),
        unidad: campo(celdas, "unidad") || undefined,
      };
      const parsed = crearProductoSchema.safeParse(entrada);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");

      const nombreCategoria = campo(celdas, "categoria");
      if (!nombreCategoria) throw new Error("La categoría es obligatoria");
      let categoria = categorias.get(nombreCat(nombreCategoria));
      if (categoria && !categoria.activo) throw new Error(`La categoría "${categoria.nombre}" está desactivada`);

      const sinCodigos = !parsed.data.sku && !parsed.data.barcode;
      if (sinCodigos && categoria && existentes.has(clave(categoria.id, parsed.data.nombre))) {
        throw new ApiError(409, "Ya existe un producto con ese nombre en la categoría");
      }

      if (!categoria) {
        categoria = await db.category.create({ data: { nombre: nombreCategoria } });
        categorias.set(nombreCat(categoria.nombre), categoria);
      }
      await crearProducto(actorId, { ...parsed.data, categoryId: categoria.id });
      existentes.add(clave(categoria.id, parsed.data.nombre));
      resultado.creados++;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) resultado.omitidos++;
      resultado.errores.push({ fila, mensaje: e instanceof Error ? e.message : "Error desconocido" });
    }
  }

  await registrarAuditoria(db, {
    userId: actorId, accion: "PRODUCTOS_IMPORTADOS", entidad: "Product",
    detalle: { creados: resultado.creados, omitidos: resultado.omitidos, errores: resultado.errores.length },
  });
  return resultado;
}
