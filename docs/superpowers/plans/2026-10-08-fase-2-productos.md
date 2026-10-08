# Super MU – Fase 2 (Productos, categorías e importación CSV) Plan

> **Para ejecutar:** superpowers:executing-plans, tarea por tarea, TDD (prueba que falla → código → verde). Commit por tarea.

**Goal:** Catálogo completo: productos con cálculos automáticos, categorías editables, importación de catálogo desde CSV, y pantalla `/inventario/productos` usable.

**Architecture:** Mismo patrón de la Fase 1: rutas `/api` finas (`requireUser` + Zod) → `src/modules/*/service.ts`. El stock solo se toca por `registrarMovimiento` (servicio único de inventario, nace aquí porque el stock inicial lo necesita).

**Spec:** `docs/superpowers/specs/2026-10-08-super-mu-design.md` (§3, §4, §5, §8 y Fase 2 del §10).

## Global Constraints
- Dinero entero COP (máx. 2.000.000.000); nunca float. Stock entero.
- **El stock nunca se edita directamente:** `PATCH /api/products/:id` ignora/rechaza `stockActual`; el stock inicial se registra como movimiento `ENTRADA` motivo `INVENTARIO_INICIAL`.
- Productos con historial no se borran: se desactivan (`activo=false`). No hay DELETE.
- Insumos = `Product.tipo = "INSUMO"` (no aparecen en el POS).
- Permisos: leer = `productos.ver`; crear/editar/importar/categorías = `productos.editar`.
- Los commits terminan con `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Sin push sin permiso.

## Review Focus
1. SKU o código de barras repetido (también con mayúsculas/espacios) → 409, nunca 500; vacío se guarda como `null` (varios productos sin SKU son válidos).
2. Precios/stock negativos, decimales o enormes → 400.
3. CSV con comillas, comas dentro de campos, BOM, saltos `\r\n`, filas vacías, columnas faltantes o en otro orden → no revienta; reporta errores por fila.
4. Importar el mismo CSV dos veces no duplica: filas existentes se reportan como error "ya existe".
5. Un VENDEDOR puede ver productos pero no crear/editar/importar (403).

## Interfaces entre tareas
- T1 produce `registrarMovimiento(tx, datos)` → consumido por T3 y T4.
- T2 produce `listarCategorias`, `crearCategoria`, `actualizarCategoria`, `obtenerOCrearCategoriaPorNombre(tx, nombre)` → T4 usa la última.
- T3 produce `calcularProducto(p)`, `crearProducto`, `actualizarProducto`, `listarProductos`, `obtenerProducto`, `normalizarCodigo` → T4/T5.
- T4 produce `parsearCsv(texto)` y `importarProductos(actorId, texto)` → `{ creados, omitidos, errores: {fila, mensaje}[] }`.

---

### Task 1: Servicio único de inventario (`registrarMovimiento`)
**Files:** `src/modules/inventario/service.ts`, `tests/inventario.test.ts`
**Interface:** `registrarMovimiento(tx: Prisma.TransactionClient, d: {productId; tipo:"ENTRADA"|"SALIDA"; motivo:string; cantidad:number; costoUnitario?:number; userId:number; refTipo?:string; refId?:number; observacion?:string; permitirNegativo?:boolean}) → movimiento`.
**Tests:** ENTRADA suma y crea movimiento · SALIDA resta · SALIDA mayor al stock → `ApiError 409` y stock intacto · cantidad 0, negativa o decimal → 400 · producto inexistente → 404 · stock_actual = suma de movimientos tras varias operaciones.

### Task 2: Categorías (servicio + API)
**Files:** `src/modules/categorias/{schema,service}.ts`, `src/app/api/categories/route.ts`, `src/app/api/categories/[id]/route.ts`, `tests/categorias.test.ts`
**Reglas:** nombre único sin importar mayúsculas/espacios (409); renombrar y activar/desactivar no tocan productos; categorías desactivadas no aceptan productos nuevos.
**Tests:** permisos (401/403/200) · crear · duplicado `" cuadernos "` → 409 · renombrar · desactivar · producto de categoría desactivada aparece igual en listados (historial intacto).

### Task 3: Productos (servicio + API)
**Files:** `src/modules/productos/{schema,service}.ts`, `src/app/api/products/route.ts`, `src/app/api/products/[id]/route.ts`, `tests/productos.test.ts`
**Cálculos (`calcularProducto`):** `gananciaUnidad = precioVenta - precioCompra`; `margenPct = precioVenta>0 ? round(ganancia/precioVenta*100, 1) : 0`; `valorInventario = stockActual*precioCompra`; `estadoStock = stockActual<=0 ? "AGOTADO" : stockActual<=stockMinimo ? "BAJO" : "DISPONIBLE"`.
**Listado:** `q` (nombre/sku/barcode/marca, sin distinguir mayúsculas), `categoryId`, `tipo`, `estado` (`activo|inactivo|todos`, por defecto `activo`), `page`/`pageSize` (≤100) → `{ items, total, page, pageSize }`.
**Tests:** cálculos (ganancia 5000, margen 33.3, valor, 3 estados) · crear con stock inicial genera movimiento `INVENTARIO_INICIAL` · SKU/barcode duplicados (case/espacios) → 409 · vacíos → null y se permiten varios · validaciones numéricas → 400 · PATCH no cambia stock (si llega `stockActual` → 400) · desactivar/reactivar · búsqueda y filtros · permisos por rol (VENDEDOR lista, no crea).

### Task 4: Importación CSV
**Files:** `src/modules/productos/csv.ts`, `src/modules/productos/importar.ts`, `src/app/api/products/import/route.ts`, `tests/csv.test.ts`, `tests/importar.test.ts`, `public/ejemplo-productos.csv`
**Columnas (cabecera obligatoria, cualquier orden, acentos/mayúsculas ignorados):** `nombre*`, `sku`, `barcode`, `categoria*`, `marca`, `precio_compra`, `precio_venta`, `stock`, `stock_minimo`, `unidad`, `tipo` (`VENTA|INSUMO`, por defecto VENTA).
**Reglas:** separador `,` o `;` autodetectado · comillas y BOM soportados · cada fila en su propia transacción · categoría inexistente se crea · fila inválida/duplicada va a `errores` con su número de fila y no frena las demás · `stock>0` genera movimiento inicial.
**Tests:** parser (comillas, coma interna, `\r\n`, BOM, `;`, filas vacías) · importa N productos y crea categorías · segunda importación del mismo archivo → todo omitido con error "ya existe" · filas con error no impiden las buenas · falta columna obligatoria → 400 · 403 para VENDEDOR.

### Task 5: Pantalla `/inventario/productos`
**Files:** `src/app/(app)/inventario/productos/{page.tsx,ProductosVista.tsx,ProductoDialog.tsx,ImportarDialog.tsx,CategoriasDialog.tsx}`
**UI:** tarjetas resumen (productos, agotados, stock bajo, valor del inventario) · buscador + filtros (categoría, tipo, estado) · tabla paginada con badge de estado (menta/ámbar/coral), margen y valor · modal crear/editar (stock inicial solo al crear) · botón desactivar · importar CSV (selector de archivo + vista de resultado con errores) · gestionar categorías. Vendedor: solo lectura (sin botones de edición).
**Verificación:** typecheck + build + peticiones reales con cookie de admin y de vendedor.

### Task 6: Catálogo de ejemplo
Importar `public/ejemplo-productos.csv` (≈25 productos de papelería en 8 categorías, mezcla de stock normal/bajo/agotado) en la BD de desarrollo por la API y confirmar el listado.
