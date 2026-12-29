# Super MU

Sistema administrativo para la papelería Super MU: **vender, comprar, controlar el inventario y la caja, y saber cuánto se ganó.**

## Puesta en marcha

```bash
npm install
cp .env.example .env        # y cambia SESSION_SECRET por un texto aleatorio largo
npm run db:push             # crea la base de datos (SQLite)
npm run db:seed             # roles, categorías y administrador inicial
npm run dev                 # http://localhost:3000
```

Administrador inicial: `admin@supermu.com` / `Admin12345` (cámbiala al entrar: clic en tu nombre, arriba a la derecha).

El encabezado del ticket puede llevar NIT, dirección y teléfono: llena `NEGOCIO_NIT`, `NEGOCIO_DIRECCION` y `NEGOCIO_TELEFONO` en `.env`.

Si vas a servir el sitio por https, pon `COOKIE_SECURE="true"` en `.env`. Por http (red local) déjalo en `false`, o el navegador descarta la sesión.

## Qué incluye

| Módulo | Qué hace |
|---|---|
| **Dashboard** | Ventas, ganancia, gastos y utilidad por período (hoy, ayer, semana, mes o rango), deuda a proveedores, alertas de stock, gráficas, **meta de ventas del mes** (avance, ritmo, proyección y cuánto vender por día) e **informe ejecutivo imprimible/PDF** |
| **Ventas** | Punto de venta con escáner, descuento, pago dividido y cambio; historial, ticket imprimible, anulación y devoluciones |
| **Kits y packs** | Productos armados con otros (“kit escolar”): al venderlos se descuentan los componentes, el stock del kit se calcula solo y el costo es el de sus componentes |
| **Cotizaciones** | Presupuestos imprimibles (tamaño carta) con vigencia para colegios u oficinas; un clic los carga en el punto de venta y quedan marcados como vendidos |
| **Promociones** | 3x2, porcentaje o precio por mayor por producto o categoría, con vigencia; el punto de venta las aplica solo y el servidor las recalcula |
| **Clientes y fiados** | Clientes con cupo de crédito, venta a crédito (total o mezclada con otros pagos), abonos (el efectivo entra a la caja), saldo por cliente y recordatorio de cobro por WhatsApp |
| **Inventario** | Productos y categorías (importación CSV), movimientos, ajustes y conteo físico, alertas de reposición con pedido por WhatsApp y **orden de compra imprimible** por proveedor |
| **Compras** | Compras a proveedores con vencimiento, abonos y anulación; proveedores con su saldo; **agenda de pagos** con calendario y aviso por WhatsApp |
| **Caja** | Apertura y cierre de turno que cuadra (con conteo de billetes y monedas y comprobante imprimible de 80 mm), ingresos/egresos/retiros, gastos |
| **Reportes** | Ventas, inventario, compras, rentabilidad y gastos, con exportación a Excel (CSV) |
| **Administración** | Usuarios y auditoría de todo lo que pasa |

Atajos del punto de venta: `F2` buscar/escanear · `F9` cobrar.
En toda la app: `Ctrl K` abre la búsqueda global (productos, proveedores, ventas por número, facturas y pantallas) y la campana de la barra superior avisa de pagos vencidos, agotados, stock bajo y caja.

## Posicionamiento (SEO local y buscadores de IA)

Solo el login y las guías de papelería (`/guias`) son públicos e indexables; el resto del sistema es privado. Para que Google y los asistentes de IA ubiquen el negocio, llena en `.env` `SITE_URL`, `NEGOCIO_CIUDAD`, `NEGOCIO_DEPARTAMENTO`, `NEGOCIO_DIRECCION`, `NEGOCIO_TELEFONO`, `NEGOCIO_LAT` y `NEGOCIO_LON` (lo que quede vacío no se publica). Genera `robots.txt`, `sitemap.xml`, `llms.txt`, un canal RSS en `/guias/feed.xml` y la ficha schema.org del negocio. Las guías están en `src/lib/guias.ts`. Más detalle en `docs/diseno-tokens.md`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas (Vitest, usa `prisma/test.db`) |
| `npm run typecheck` | Revisa tipos |
| `npm run lint` | ESLint (reglas de Next y React) |
| `npm run db:demo` | Llena la BD de desarrollo con datos de demostración a gran escala (2.000 productos, ~6.500 ventas, compras, caja y gastos). Reemplaza los datos de negocio, no toca usuarios |
| `npm run db:demo -- --productos 5000 --dias 365` | Lo mismo con otro volumen |
| `npm run test:e2e` | Pruebas de navegador (Playwright): login, venta en efectivo, fiado con abono y carga de las pantallas. Usan su propia base y el puerto 3100 (la primera vez: `npx playwright install chromium`) |
| `npm run test:capturas` | Capturas de las pantallas en modo claro, oscuro y celular en `e2e-resultados/capturas/` para revisarlas a ojo |
| `npm run db:backup` | Copia de seguridad de la base en `backups/` (una por día, conserva 14). También se hace sola la primera vez que alguien entra cada día; con `RESPALDO_CARPETA_EXTRA` (carpeta de OneDrive/Drive/USB) deja además una segunda copia fuera del equipo |
| `npm run db:reset` | Borra y recrea la BD de desarrollo con el seed |

## Documentación

- Diseño: `docs/superpowers/specs/2026-10-08-super-mu-design.md`
- Planes de implementación: `docs/superpowers/plans/`
