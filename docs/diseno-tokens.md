# Tokens y utilidades de diseño · Super MU

Todo vive en `src/app/globals.css`. Los valores cambian solos entre modo claro y oscuro; no se escriben colores a mano en los componentes.

## Color

| Token | Uso |
|---|---|
| `primary`, `brand-2`, `brand-3`, `brand-deep` | Marca violeta. `bg-brand` es el degradado completo |
| `brand-50 … brand-950` | Escala fija de la marca |
| `accent`, `accent-2` | Amarillo "resaltador". `bg-brand-accent` es su degradado |
| `mint`, `coral`, `sky`, `pink` | Apoyos para estados y gráficas |
| `chart-1 … chart-6` | Paleta de gráficas (`bg-chart-3`, `var(--chart-3)`) |
| `success`, `warning`, `destructive` + `*-ink` | Estados y la tinta legible sobre su fondo tenue |

### Tonos semánticos

`tone-success`, `tone-warning`, `tone-danger`, `tone-info`, `tone-brand`: fondo teñido + tinta + aro fino. Úsalos para insignias, chips y fichas. En un `Badge`, pásalos como `className` o con `variant="success" | "warning" | "danger" | "info" | "brand"`.

## Tipografía

- Fuentes: **Fredoka** para titulares y cifras (`font-display`), **Nunito** para el texto.
- Escala: `text-display`, `text-headline`, `text-title`, `text-eyebrow` (traen su interlineado y espaciado).
- `page-title`: título de pantalla con subrayado amarillo animado.
- `eyebrow`: etiqueta pequeña en mayúsculas espaciadas (encima de una cifra).
- `num`: cifras con ancho uniforme, para que las columnas de dinero queden alineadas.
- `text-gradient`, `text-gradient-accent`: texto con degradado.

## Superficies

- `Card` tiene variantes: `default`, `raised`, `glass`, `tinted`, `brand`, `outline`, y `interactive` para elevarse al pasar el cursor.
- `glass`, `glass-dark`: cristal esmerilado.
- `ring-brand`: borde de 1 px con degradado de marca.
- `spot`: luz que sigue al cursor (necesita `TarjetaLuz`, que fija `--mx` y `--my`).
- `lift`: elevación al pasar el cursor. `shine`: barrido de brillo.
- Sombras: `shadow-soft`, `shadow-lift`, `shadow-glow`, `shadow-glow-accent`, `shadow-glow-success`. Están teñidas de violeta.

## Botones

`Button` admite `variant`: `default`, `accent`, `success`, `destructive`, `outline`, `secondary`, `ghost`, `link`. No pongas `bg-*` en un botón: usa la variante, o el degradado de la variante tapará el color.

## Movimiento

- Entradas: `animate-fade-up`, `animate-fade-in`, `animate-pop`; con `stagger` y `style={{"--i": n}}` se escalonan.
- Ambiente: `animate-float`, `animate-float-slow`, `animate-blob`, `animate-pan`.
- Datos: `animate-grow-y`, `animate-grow-x`, `animate-draw`, `animate-ring`.
- Duraciones: `--dur-fast`, `--dur-base`, `--dur-slow`. Curvas: `--ease-out-expo`, `--ease-spring`.
- `skeleton`: bloque de carga con brillo.
- Con "reducir movimiento" activado en el sistema, todo queda casi estático.

## Piezas reutilizables

`AvatarProducto`, `Confeti`, `TarjetaLuz`, `ChipsPeriodo`, `EstadoVacio`, `Paginacion` en `src/components/comunes/`.

## Tablas y filtros

- `tabla-card`: contenedor estándar de una tabla (borde, sombra suave, hilo de marca arriba y filas que se tiñen al pasar el cursor). Combínalo con `opacity-60` mientras carga.
- `barra-filtros`: fila de filtros que se parte sola en pantallas angostas.
- `tecla`: etiqueta de atajo de teclado (`<kbd className="tecla">F9</kbd>`).

## Posicionamiento (SEO local y buscadores de IA)

Solo el login es público e indexable; lo demás lleva `noindex` y `Disallow`. Los datos salen de variables de entorno (ver `.env.example`: `SITE_URL`, `NEGOCIO_*`) y lo que se deje vacío no se publica.

- `src/lib/negocio.ts`: datos del negocio y ficha schema.org (`OfficeEquipmentStore` con dirección y coordenadas).
- `robots.txt`: permite `/login` y `/llms.txt`, también a los rastreadores de IA (GPTBot, ClaudeBot, PerplexityBot, Google-Extended…).
- `sitemap.xml`, `manifest.webmanifest` y `llms.txt` (ficha en texto plano para asistentes de IA).
- Etiquetas `geo.placename`, `geo.position` e `ICBM` cuando hay ciudad y coordenadas.

### Guías públicas (`/guias`)

Seis guías de papelería (útiles escolares, cuadernos, papel y gramaje, escritura, oficina en casa, manualidades y cómo ahorrar) que viven en `src/lib/guias.ts`. Para agregar una, añade un objeto a `GUIAS`: la página, el sitemap, `llms.txt` y los datos estructurados (Article, FAQPage y BreadcrumbList) se generan solos. Cada una lleva el nombre, la ciudad y el contacto del negocio según el `.env`.
