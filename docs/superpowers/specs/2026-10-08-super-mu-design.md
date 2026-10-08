# Super MU – Diseño del sistema administrativo para papelería

Fecha: 2026-10-08 · Fuentes: `PRD-papeleria.md`, `TDD-papeleria.md` (este documento las ajusta donde se indica).

## 1. Objetivo
Aplicación web para que el administrador de la papelería **Super MU** venda, compre, controle inventario y caja, y sepa cuánto ganó. Simple, rápida, clara y visualmente cuidada. No es un sistema contable.

**Usuarios:** un único rol, **Administrador**, que hace todo (es una página administrativa de la papelería). *Decisión 2026-10-08: se descartan los roles Vendedor e Inventario del PRD; el mapa rol → permisos queda en código para añadir roles más adelante si hiciera falta.*

**Éxito:** una venta en menos de 30 s; el stock siempre igual a la suma de movimientos; el cierre de caja cuadra; usable en PC, tablet y celular.

## 2. Stack
Next.js (TypeScript, App Router) · Prisma · SQLite en desarrollo (migrable a PostgreSQL) · Tailwind + shadcn/ui · Recharts · Zod · sesión con cookie httpOnly + bcrypt · Vitest para pruebas.

## 3. Arquitectura y carpetas
```
prisma/            schema.prisma, migraciones, seed
src/app/(auth)/login
src/app/(app)/     dashboard ventas inventario compras caja reportes admin
src/app/api/       rutas finas: sesión + permiso + Zod, luego llaman al servicio
src/modules/<modulo>/{service.ts,schema.ts}
src/lib/           db, sesión, permisos, formato COP, auditoría
src/components/    ui/, layout/, marca/
public/brand/      logo.svg, icon.svg, favicon
```
- Todo cálculo y toda transacción vive en `modules/*/service.ts`; el frontend solo muestra.
- El stock solo se modifica desde `inventario/service.ts` (`registrarMovimiento`).
- Permisos: mapa `rol → claves` en `lib/permisos.ts`; el backend los exige en cada ruta y la UI oculta lo no permitido.
- **Cambio frente al TDD:** sin tablas `permissions`/`role_permissions` (3 roles fijos). Se añaden si hacen falta roles personalizados.

## 4. Modelo de datos (15 tablas)
`Role`, `User` · `Category`, `Product` · `Supplier` · `InventoryMovement` · `Purchase`, `PurchaseItem`, `PurchasePayment` · `Sale`, `SaleItem`, `SalePayment` · `CashSession`, `CashEntry` · `AuditLog`.

Cambios frente al TDD:
- Devoluciones sin tablas propias: `SaleItem.cantidadDevuelta` + `InventoryMovement` (entrada, motivo devolución cliente) ligado a la venta; el motivo y el reintegro de stock quedan en el movimiento y en el `AuditLog`.
- `CashEntry` unifica ingresos, egresos, retiros y gastos (los gastos llevan categoría, método de pago y comprobante opcional).
- `PurchasePayment` registra abonos; el saldo del proveedor se calcula, no se edita.

Reglas: dinero como entero COP; borrado lógico (`activo`/`estado`); insumos = `Product.tipo = INSUMO` (no aparecen en el POS); `SaleItem.costoUnitario` copia el último precio de compra al vender; `stock_actual` es caché verificable; índices en `barcode`, `sku`, `Sale.fecha`, `InventoryMovement(productId, fecha)`.

## 5. Reglas de negocio (una transacción cada una)
- **Venta:** valida stock y caja abierta, calcula totales en backend, crea venta/ítems/pagos, movimiento de salida por ítem, auditoría. Descuento ≤ subtotal. Una caja abierta por usuario.
- **Compra:** crea compra e ítems, movimientos de entrada, actualiza `precio_compra`, auditoría.
- **Devolución:** cantidad ≤ vendida − ya devuelta; si reintegra, movimiento de entrada.
- **Anulación de venta/compra:** solo Admin; movimientos inversos; nunca DELETE.
- **Ajuste de inventario:** exige motivo y observación.
- **Cierre de caja:** esperado = inicial + ventas en efectivo + ingresos − egresos − retiros; diferencia = contado − esperado.

## 6. Permisos
Solo existe el rol **ADMIN**, con todos los permisos. El backend sigue exigiendo el permiso en cada ruta (`requireUser(req, permiso)`) y un usuario con un rol sin permisos recibe 403; así, añadir un rol nuevo es agregar una línea al mapa `rol → claves` en `lib/permisos.ts`.

## 7. API
Prefijo `/api`, todas con sesión y permiso: `auth` (login, logout, me) · `products` (+import) · `categories` · `inventory` (+movements, adjust, alerts) · `suppliers` · `purchases` (+pay, void) · `sales` (+void, returns) · `cash` (current, open, movement, close, sessions; gastos como entradas) · `dashboard` · `reports/{sales,inventory,purchases,profit,expenses}` con `format=csv` · `users`, `roles`, `audit`.

## 8. Identidad de marca y UX
- **Nombre:** Super MU. **Logo:** "M" formada por lápiz y regla en un cuadrado redondeado; versión ícono y favicon.
- **Paleta:** violeta `#5B21B6` (principal) · amarillo post-it `#FACC15` (acento / botón Cobrar) · coral `#FB7185` (alertas) · menta `#34D399` (éxito, ganancia) · crema `#FAF7F2` (fondo) · tinta `#1E1B2E` (texto). Modo oscuro opcional.
- **Estilo:** tarjetas redondeadas, sombras suaves, tipografía amigable, POS con botones grandes (tablet).
- **Pantallas:** POS con buscador/escáner arriba y carrito a la derecha; dashboard con tarjetas → alertas → 3 gráficas y selector de período; tablas con búsqueda, filtros, paginación y formularios en modales; menú lateral en escritorio, colapsable en tablet/celular.
- **Menú:** Dashboard · Ventas (Nueva venta, Historial) · Inventario (Productos, Movimientos, Alertas) · Compras (Nueva, Historial, Proveedores) · Caja (Actual, Gastos, Cierres) · Reportes · Administración (Usuarios, Auditoría).

## 9. Calidad y seguridad
Pruebas automáticas obligatorias en: finalizar venta, confirmar compra, devolución, anulación, cierre de caja (stock y movimientos cuadran) y permisos por rol. bcrypt, cookie httpOnly, límite de intentos de login, Zod en cada endpoint, logs de error. Seed: admin, 3 roles, categorías base.

## 10. Fases
| Fase | Entregable | Aceptación |
|---|---|---|
| 0 Cimientos | Proyecto, tema, logo/ícono, esquema Prisma, seed | App con marca y BD creada |
| 1 Acceso | Login, sesión, layout y menú, usuarios | Solo entra el administrador; sin sesión redirige a login |
| 2 Productos | Productos, categorías, importación CSV | Catálogo de ejemplo cargado |
| 3 Proveedores e inventario | Proveedores, movimientos, ajustes, alertas | Ajuste genera movimiento |
| 4 Compras | Compras con abonos | Sube stock y deuda |
| 5 Ventas | POS, ticket, anulación, devolución | Venta baja stock; devolución lo repone |
| 6 Caja y gastos | Apertura, cierre, gastos | Cierre cuadra |
| 7 Dashboard y reportes | Tarjetas, gráficas, 5 reportes CSV | Cifras = datos de prueba |
| 8 Pulido | Auditoría, backup diario, atajos, responsive | Revisión PC/tablet/celular |

Cada fase termina con pruebas y un commit. Ventas, compras e inventario se prueban juntos antes de caja y reportes.

## 11. Fuera de alcance
Facturación electrónica DIAN, clientes y fiado, multi-sucursal, tienda en línea, contabilidad completa, app móvil nativa. La arquitectura queda preparada para sumarlos.
