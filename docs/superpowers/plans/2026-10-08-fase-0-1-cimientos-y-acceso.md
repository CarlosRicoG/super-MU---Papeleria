# Super MU – Fases 0 y 1 (Cimientos y Acceso) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar en pie el proyecto Super MU con identidad de marca, base de datos completa (15 tablas) y datos semilla, más login seguro, roles/permisos y un layout con menú que cambia según el rol, incluyendo la gestión de usuarios.

**Architecture:** Un solo proyecto Next.js (App Router). Rutas `/api` finas que validan sesión, permiso (`requireUser`) y entrada (Zod) y delegan en `src/modules/*/service.ts`. Prisma + SQLite. Sesión = JWT firmado (jose) en cookie httpOnly; en cada request de API se recarga el usuario desde BD para respetar desactivaciones. Permisos = mapa `rol → claves` en código (`src/lib/permisos.ts`).

**Tech Stack:** Next.js 15.5 (TypeScript, App Router) · React 19 · Prisma 6 + SQLite · Tailwind 4 + shadcn/ui · Zod 3 · jose · bcryptjs · Vitest 3 · lucide-react.

**Spec:** `docs/superpowers/specs/2026-10-08-super-mu-design.md`

**Fases siguientes (planes aparte):** 2 Productos · 3 Proveedores e inventario · 4 Compras · 5 Ventas · 6 Caja y gastos · 7 Dashboard y reportes · 8 Auditoría, backup y pulido (incluye modo oscuro).

## Global Constraints

- Stack fijo: Next.js (TypeScript) · Prisma · SQLite en desarrollo (migrable a PostgreSQL) · Tailwind + shadcn/ui · Zod · sesión con cookie httpOnly + bcrypt.
- Dinero siempre entero en pesos COP; nunca `float`.
- Borrado lógico (`activo`/`estado`); nunca DELETE sobre datos con historial.
- Permisos como mapa en código (`rol → claves`); sin tablas `permissions`/`role_permissions`. Roles fijos: `ADMIN`, `VENDEDOR`, `INVENTARIO`.
- El backend exige el permiso en cada ruta (`requireUser(req, permiso)`); la UI solo oculta.
- Todo cálculo y toda transacción vive en `src/modules/*/service.ts`; las rutas `/api` solo validan y llaman.
- Contraseñas con bcrypt, cookie httpOnly, límite de intentos de login, Zod en cada endpoint.
- Paleta: violeta `#5B21B6` (principal) · amarillo `#FACC15` (acento) · coral `#FB7185` (alertas) · menta `#34D399` (éxito) · crema `#FAF7F2` (fondo) · tinta `#1E1B2E` (texto).
- Interfaz en español (es-CO). Menú: Dashboard · Ventas · Inventario · Compras · Caja · Reportes · Administración.
- Los commits terminan con `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. No se hace `git push` sin que el usuario lo pida.

## Review Focus

1. Correo con mayúsculas/espacios (`" ADMIN@SuperMU.com "`) debe iniciar sesión igual que el normalizado → Task 5.
2. Usuario desactivado con cookie todavía válida debe recibir 401 en la siguiente petición → Task 5.
3. Desactivar o bajar de rol al último administrador activo debe rechazarse con 409 → Task 6.
4. Crear usuario con contraseña corta, correo repetido (aunque cambie mayúsculas) o rol inexistente debe devolver 400/409, nunca 500 → Task 6.
5. Cookie manipulada, firmada con otro secreto o ausente se trata como "sin sesión" (401 en API, redirección a `/login` en páginas) → Tasks 4, 5 y 7.

## Estructura de archivos

| Archivo | Responsabilidad |
|---|---|
| `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.gitattributes`, `.env.example` | Configuración del proyecto |
| `prisma/schema.prisma` | Las 15 tablas |
| `prisma/seed-base.ts` | `sembrarBase(db)` (roles y categorías), `sembrarAdmin(db, datos)`; reutilizado por tests |
| `prisma/seed.ts` | Script ejecutable del seed |
| `src/lib/db.ts` | Cliente Prisma singleton |
| `src/lib/money.ts` | `formatCOP`, `parseCOP` |
| `src/lib/permisos.ts` | Roles, permisos, `tienePermiso`, `permisosDe`, `ETIQUETA_ROL` |
| `src/lib/menu.ts` | Menú por rol, `rutaInicio`, `itemParaRuta` |
| `src/lib/hash.ts` | bcrypt |
| `src/lib/token.ts` | JWT firmar/verificar, nombre de cookie |
| `src/lib/cookie.ts` | Aplicar/limpiar cookie de sesión |
| `src/lib/api.ts` | `ApiError`, `conApi`, `leerJson` |
| `src/lib/guard.ts` | `requireUser(req, permiso?)` |
| `src/lib/session.ts` | `getUsuarioActual()` para páginas |
| `src/lib/audit.ts` | `registrarAuditoria` |
| `src/lib/utils.ts` | `cn()` (shadcn) |
| `src/modules/auth/{schema,service}.ts` | Login con bloqueo |
| `src/modules/usuarios/{schema,service}.ts` | CRUD de usuarios y roles |
| `src/app/api/auth/{login,logout,me}/route.ts`, `src/app/api/users/route.ts`, `src/app/api/users/[id]/route.ts`, `src/app/api/roles/route.ts` | API |
| `src/middleware.ts` | Redirige a `/login` si no hay sesión válida |
| `src/app/globals.css`, `src/app/layout.tsx` | Tema y fuentes |
| `src/components/marca/Logo.tsx`, `public/brand/*`, `src/app/icon.svg` | Marca |
| `src/components/layout/{NavContenido,Sidebar,Topbar}.tsx` | Shell de la app |
| `src/app/(auth)/login/{page.tsx,LoginForm.tsx}` | Login |
| `src/app/(app)/{layout,dashboard/page,[...modulo]/page,admin/usuarios/{page,UsuariosTabla}}.tsx` | Páginas |
| `tests/**` | Pruebas |

---

### Task 1: Proyecto base, configuración y arnés de pruebas

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.gitattributes`, `.env.example`, `.env` (no versionado), `tests/global-setup.ts`, `tests/smoke.test.ts`

**Interfaces:**
- Produces: scripts `npm run dev|build|test|typecheck|db:push|db:seed|db:reset`; alias `@/*` → `src/*`; variables `DATABASE_URL`, `SESSION_SECRET`.

- [ ] **Step 1: Crear `package.json`**

```json
{
  "name": "super-mu",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "db:push": "prisma db push",
    "db:seed": "tsx prisma/seed.ts",
    "db:reset": "prisma db push --force-reset && tsx prisma/seed.ts"
  },
  "prisma": { "seed": "tsx prisma/seed.ts" }
}
```

- [ ] **Step 2: Instalar dependencias**

```bash
cd "C:/Users/VELONET/Documents/super MU"
npm i next@15.5 react@19 react-dom@19 @prisma/client@6 zod@3 jose bcryptjs lucide-react clsx tailwind-merge class-variance-authority tw-animate-css
npm i -D typescript@5.9 @types/node@22 @types/react@19 @types/react-dom@19 tailwindcss@4 @tailwindcss/postcss@4 prisma@6 tsx vitest@3
```
Expected: termina sin errores; `package.json` ahora lista `dependencies` y `devDependencies`.

- [ ] **Step 3: Archivos de configuración**

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`next.config.ts`:
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

`postcss.config.mjs`:
```js
export default { plugins: { "@tailwindcss/postcss": {} } };
```

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    globalSetup: ["./tests/global-setup.ts"],
    fileParallelism: false,
    include: ["tests/**/*.test.ts"],
    env: {
      DATABASE_URL: "file:./test.db",
      SESSION_SECRET: "test-secret-test-secret-test-secret-123",
    },
  },
});
```

`tests/global-setup.ts`:
```ts
import { execSync } from "node:child_process";

export default function setup() {
  execSync("npx prisma db push --force-reset --skip-generate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
  });
}
```

`.gitignore`:
```
node_modules
.next
next-env.d.ts
.env
prisma/*.db
prisma/*.db-journal
backups/
*.tsbuildinfo
```

`.gitattributes`:
```
* text=auto eol=lf
```

`.env.example`:
```
DATABASE_URL="file:./dev.db"
SESSION_SECRET="cambia-esto-por-un-texto-aleatorio-de-32-o-mas-caracteres"
SEED_ADMIN_EMAIL="admin@supermu.com"
SEED_ADMIN_PASSWORD="Admin12345"
```

- [ ] **Step 4: Crear `.env` local con un secreto real**

```bash
node -e "const c=require('crypto');require('fs').writeFileSync('.env',['DATABASE_URL=\"file:./dev.db\"','SESSION_SECRET=\"'+c.randomBytes(32).toString('hex')+'\"','SEED_ADMIN_EMAIL=\"admin@supermu.com\"','SEED_ADMIN_PASSWORD=\"Admin12345\"',''].join('\n'))"
```
Expected: existe `.env` (ignorado por git).

- [ ] **Step 5: Prueba de humo (test que debe pasar solo si el arnés funciona)**

`tests/smoke.test.ts`:
```ts
import { describe, expect, it } from "vitest";

describe("arnés de pruebas", () => {
  it("expone las variables de entorno de test", () => {
    expect(process.env.DATABASE_URL).toBe("file:./test.db");
    expect(process.env.SESSION_SECRET!.length).toBeGreaterThanOrEqual(32);
  });
});
```

La global-setup necesita un schema de Prisma; crea uno mínimo temporal para esta tarea (se reemplaza en Task 3):

`prisma/schema.prisma`:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model Temp {
  id Int @id
}
```

- [ ] **Step 6: Ejecutar**

Run: `npm test`
Expected: PASS (1 test). Prisma crea `prisma/test.db`.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: proyecto Next.js, configuracion y arnes de pruebas

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Marca y tema (colores, fuentes, logo, ícono, componentes UI)

**Files:**
- Create: `src/app/globals.css`, `src/app/layout.tsx`, `src/lib/utils.ts`, `components.json`, `src/components/marca/Logo.tsx`, `public/brand/logo.svg`, `public/brand/icon.svg`, `src/app/icon.svg`, `src/app/page.tsx` (temporal)
- Generated by shadcn: `src/components/ui/*`

**Interfaces:**
- Produces: `cn(...classes)` en `@/lib/utils`; `<Logo size="sm|md|lg" claro?: boolean />` y `<LogoMark className? />` en `@/components/marca/Logo`; tokens Tailwind `bg-primary`, `bg-accent`, `bg-sidebar`, `text-muted-foreground`, `font-display`, etc.; componentes shadcn: button, input, label, card, dialog, select, table, badge, sheet, sonner, switch, separator.

- [ ] **Step 1: Utilidad `cn` y `components.json`**

`src/lib/utils.ts`:
```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

`components.json`:
```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": { "config": "", "css": "src/app/globals.css", "baseColor": "neutral", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "iconLibrary": "lucide"
}
```

- [ ] **Step 2: Tema `src/app/globals.css`**

```css
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.875rem;
  --background: #faf7f2;
  --foreground: #1e1b2e;
  --card: #ffffff;
  --card-foreground: #1e1b2e;
  --popover: #ffffff;
  --popover-foreground: #1e1b2e;
  --primary: #5b21b6;
  --primary-foreground: #ffffff;
  --secondary: #f3eefb;
  --secondary-foreground: #3b1478;
  --muted: #f1ecf8;
  --muted-foreground: #6b6580;
  --accent: #facc15;
  --accent-foreground: #1e1b2e;
  --destructive: #e11d48;
  --border: #e8e1f2;
  --input: #d9d0e8;
  --ring: #7c3aed;
  --coral: #fb7185;
  --mint: #34d399;
  --success: #059669;
  --sidebar: #2e1065;
  --sidebar-foreground: #ede9fe;
  --sidebar-accent: #4c1d95;
  --sidebar-primary: #facc15;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-coral: var(--coral);
  --color-mint: var(--mint);
  --color-success: var(--success);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-primary: var(--sidebar-primary);
  --radius-sm: calc(var(--radius) - 6px);
  --radius-md: calc(var(--radius) - 3px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --font-sans: var(--font-nunito), ui-sans-serif, system-ui, sans-serif;
  --font-display: var(--font-fredoka), var(--font-nunito), sans-serif;
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-sans antialiased;
  }
  h1, h2, h3 {
    font-family: var(--font-display);
  }
}
```

- [ ] **Step 3: Logo e ícono (SVG)**

`public/brand/icon.svg` y `src/app/icon.svg` (mismo contenido):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7c3aed"/>
      <stop offset="1" stop-color="#4c1d95"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#g)"/>
  <path d="M16 47V19l15 17 15-17v28" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16 47v-7" stroke="#facc15" stroke-width="6" stroke-linecap="round"/>
  <path d="M55 24h3M55 30h2M55 36h3" stroke="#facc15" stroke-width="2" stroke-linecap="round" opacity=".9"/>
</svg>
```
`public/brand/logo.svg`: copia de `icon.svg` (la "M" lleva la punta de lápiz amarilla a la izquierda y las marcas de regla a la derecha).

- [ ] **Step 4: Componente `Logo`**

`src/components/marca/Logo.tsx`:
```tsx
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-10", className)} aria-hidden="true">
      <defs>
        <linearGradient id="mu-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset="1" stopColor="#4c1d95" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#mu-g)" />
      <path d="M16 47V19l15 17 15-17v28" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 47v-7" stroke="#facc15" strokeWidth="6" strokeLinecap="round" />
      <path d="M55 24h3M55 30h2M55 36h3" stroke="#facc15" strokeWidth="2" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}

const TAMANOS = { sm: "size-8", md: "size-10", lg: "size-14" } as const;
const TEXTOS = { sm: "text-xl", md: "text-2xl", lg: "text-4xl" } as const;

export function Logo({ size = "md", claro = false }: { size?: keyof typeof TAMANOS; claro?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={TAMANOS[size]} />
      <span className={cn("font-display font-bold leading-none tracking-tight", TEXTOS[size], claro ? "text-white" : "text-foreground")}>
        Super <span className={claro ? "text-accent" : "text-primary"}>MU</span>
      </span>
    </span>
  );
}
```

- [ ] **Step 5: Layout raíz y página temporal**

`src/app/layout.tsx`:
```tsx
import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";

const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });

export const metadata: Metadata = {
  title: "Super MU",
  description: "Sistema administrativo de la papelería Super MU",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${nunito.variable} ${fredoka.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

`src/app/page.tsx` (temporal, se reemplaza en Task 8):
```tsx
import { Logo } from "@/components/marca/Logo";

export default function Home() {
  return (
    <main className="grid min-h-screen place-items-center">
      <Logo size="lg" />
    </main>
  );
}
```

- [ ] **Step 6: Agregar componentes shadcn**

```bash
npx shadcn@latest add button input label card dialog select table badge sheet sonner switch separator --yes
```
Expected: se crean archivos en `src/components/ui/` y se instalan sus dependencias (radix, next-themes). Si pregunta por sobrescribir `globals.css`, responder **no** (el tema ya está definido). Si lo sobrescribió, restaurar con `git checkout src/app/globals.css` o recrear el contenido del Step 2.

- [ ] **Step 7: Verificar tipos y build**

Run: `npm run typecheck && npm run build`
Expected: ambos terminan sin errores.

- [ ] **Step 8: Verificación visual**

Run: `npm run dev` y abrir `http://localhost:3000`.
Expected: fondo crema, el logo Super MU (cuadro violeta con "M") centrado, pestaña con el ícono. Detener el servidor.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: marca Super MU (tema, logo, icono) y componentes UI

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Esquema de base de datos y datos semilla

**Files:**
- Modify (reemplazar): `prisma/schema.prisma`
- Create: `prisma/seed-base.ts`, `prisma/seed.ts`, `src/lib/db.ts`, `src/lib/hash.ts`, `tests/helpers.ts`, `tests/seed.test.ts`
- Delete: `tests/smoke.test.ts`

**Interfaces:**
- Produces: `db` (PrismaClient singleton) de `@/lib/db`; `hashPassword(p): Promise<string>`, `verifyPassword(p, hash): Promise<boolean>` de `@/lib/hash`; `ROLES_BASE`, `CATEGORIAS_BASE`, `sembrarBase(db: PrismaClient): Promise<void>`, `sembrarAdmin(db, {nombre,email,password}): Promise<boolean>` (true si lo creó) de `prisma/seed-base`; helpers de test `resetDb()`, `crearUsuario(rol, email?, password?)`, `cookieDe(user)`, `peticion(url, opts)` en `tests/helpers.ts`.
- Valores de estado se guardan como `String` (SQLite): `tipo` producto `VENTA|INSUMO`, movimientos `ENTRADA|SALIDA`, etc.

- [ ] **Step 1: Escribir la prueba que falla**

`tests/seed.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { CATEGORIAS_BASE, ROLES_BASE, sembrarAdmin, sembrarBase } from "../prisma/seed-base";
import { resetDb } from "./helpers";

describe("seed", () => {
  beforeEach(async () => {
    await resetDb();
    await db.role.deleteMany();
    await db.category.deleteMany();
  });

  it("crea los 3 roles y las categorías base, y es idempotente", async () => {
    await sembrarBase(db);
    await sembrarBase(db);
    const roles = await db.role.findMany({ orderBy: { id: "asc" } });
    expect(roles.map((r) => r.nombre)).toEqual([...ROLES_BASE]);
    expect(await db.category.count()).toBe(CATEGORIAS_BASE.length);
  });

  it("crea un único administrador y no lo duplica", async () => {
    await sembrarBase(db);
    const datos = { nombre: "Administrador", email: "admin@supermu.com", password: "Admin12345" };
    expect(await sembrarAdmin(db, datos)).toBe(true);
    expect(await sembrarAdmin(db, datos)).toBe(false);
    const admins = await db.user.findMany({ where: { role: { nombre: "ADMIN" } }, include: { role: true } });
    expect(admins).toHaveLength(1);
    expect(admins[0].passwordHash).not.toBe(datos.password);
  });
});
```

- [ ] **Step 2: Ejecutar para verificar que falla**

Run: `npx vitest run tests/seed.test.ts`
Expected: FAIL (no existen `seed-base`, `helpers` ni el esquema).

- [ ] **Step 3: Esquema completo**

Reemplazar `prisma/schema.prisma`:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// ---------- Acceso ----------
model Role {
  id     Int    @id @default(autoincrement())
  nombre String @unique // ADMIN | VENDEDOR | INVENTARIO
  users  User[]
}

model User {
  id               Int       @id @default(autoincrement())
  nombre           String
  email            String    @unique
  passwordHash     String
  roleId           Int
  role             Role      @relation(fields: [roleId], references: [id])
  activo           Boolean   @default(true)
  intentosFallidos Int       @default(0)
  bloqueadoHasta   DateTime?
  createdAt        DateTime  @default(now())

  movimientos    InventoryMovement[]
  compras        Purchase[]
  pagosCompra    PurchasePayment[]
  ventas         Sale[]
  sesionesCaja   CashSession[]
  entradasCaja   CashEntry[]
  auditorias     AuditLog[]
}

// ---------- Catálogo ----------
model Category {
  id       Int       @id @default(autoincrement())
  nombre   String    @unique
  activo   Boolean   @default(true)
  products Product[]
}

model Supplier {
  id        Int        @id @default(autoincrement())
  nombre    String
  empresa   String?
  nit       String?
  telefono  String?
  whatsapp  String?
  correo    String?
  direccion String?
  contacto  String?
  notas     String?
  activo    Boolean    @default(true)
  products  Product[]
  purchases Purchase[]
}

model Product {
  id           Int      @id @default(autoincrement())
  nombre       String
  sku          String?  @unique
  barcode      String?  @unique
  categoryId   Int
  category     Category @relation(fields: [categoryId], references: [id])
  marca        String?
  descripcion  String?
  imagenUrl    String?
  tipo         String   @default("VENTA") // VENTA | INSUMO
  precioCompra Int      @default(0)
  precioVenta  Int      @default(0)
  stockActual  Int      @default(0)
  stockMinimo  Int      @default(0)
  unidad       String   @default("und")
  supplierId   Int?
  supplier     Supplier? @relation(fields: [supplierId], references: [id])
  activo       Boolean  @default(true)
  createdAt    DateTime @default(now())

  movimientos   InventoryMovement[]
  purchaseItems PurchaseItem[]
  saleItems     SaleItem[]
}

// ---------- Inventario ----------
model InventoryMovement {
  id            Int      @id @default(autoincrement())
  productId     Int
  product       Product  @relation(fields: [productId], references: [id])
  tipo          String // ENTRADA | SALIDA
  motivo        String // COMPRA | VENTA | DEVOLUCION_CLIENTE | AJUSTE | DANADO | PERDIDO | CONSUMO_INTERNO | ...
  cantidad      Int
  costoUnitario Int      @default(0)
  userId        Int
  user          User     @relation(fields: [userId], references: [id])
  fecha         DateTime @default(now())
  refTipo       String?
  refId         Int?
  observacion   String?

  @@index([productId, fecha])
}

// ---------- Compras ----------
model Purchase {
  id         Int      @id @default(autoincrement())
  supplierId Int
  supplier   Supplier @relation(fields: [supplierId], references: [id])
  fecha      DateTime @default(now())
  nroFactura String?
  total      Int
  estadoPago String   @default("PENDIENTE") // PAGADA | PENDIENTE | PARCIAL
  pagado     Int      @default(0)
  estado     String   @default("CONFIRMADA") // CONFIRMADA | ANULADA
  userId     Int
  user       User     @relation(fields: [userId], references: [id])
  notas      String?

  items    PurchaseItem[]
  payments PurchasePayment[]
}

model PurchaseItem {
  id             Int      @id @default(autoincrement())
  purchaseId     Int
  purchase       Purchase @relation(fields: [purchaseId], references: [id])
  productId      Int
  product        Product  @relation(fields: [productId], references: [id])
  cantidad       Int
  precioUnitario Int
  subtotal       Int
}

model PurchasePayment {
  id         Int      @id @default(autoincrement())
  purchaseId Int
  purchase   Purchase @relation(fields: [purchaseId], references: [id])
  valor      Int
  metodo     String
  fecha      DateTime @default(now())
  userId     Int
  user       User     @relation(fields: [userId], references: [id])
}

// ---------- Ventas ----------
model Sale {
  id            Int          @id @default(autoincrement())
  nro           Int          @unique
  fecha         DateTime     @default(now())
  userId        Int
  user          User         @relation(fields: [userId], references: [id])
  subtotal      Int
  descuento     Int          @default(0)
  total         Int
  ganancia      Int
  estado        String       @default("COMPLETADA") // COMPLETADA | ANULADA
  cashSessionId Int?
  cashSession   CashSession? @relation(fields: [cashSessionId], references: [id])

  items SaleItem[]
  pagos SalePayment[]

  @@index([fecha])
}

model SaleItem {
  id               Int     @id @default(autoincrement())
  saleId           Int
  sale             Sale    @relation(fields: [saleId], references: [id])
  productId        Int
  product          Product @relation(fields: [productId], references: [id])
  cantidad         Int
  precioUnitario   Int
  costoUnitario    Int
  subtotal         Int
  cantidadDevuelta Int     @default(0)
}

model SalePayment {
  id     Int    @id @default(autoincrement())
  saleId Int
  sale   Sale   @relation(fields: [saleId], references: [id])
  metodo String // EFECTIVO | TRANSFERENCIA | TARJETA | NEQUI | DAVIPLATA | OTRO
  valor  Int
}

// ---------- Caja ----------
model CashSession {
  id               Int       @id @default(autoincrement())
  userId           Int
  user             User      @relation(fields: [userId], references: [id])
  abiertaEn        DateTime  @default(now())
  cerradaEn        DateTime?
  montoInicial     Int
  efectivoEsperado Int?
  efectivoContado  Int?
  diferencia       Int?
  estado           String    @default("ABIERTA") // ABIERTA | CERRADA

  entries CashEntry[]
  sales   Sale[]
}

model CashEntry {
  id            Int          @id @default(autoincrement())
  sessionId     Int?
  session       CashSession? @relation(fields: [sessionId], references: [id])
  tipo          String // INGRESO | EGRESO | RETIRO
  valor         Int
  concepto      String
  categoria     String?
  esGasto       Boolean      @default(false)
  metodoPago    String       @default("EFECTIVO")
  comprobanteUrl String?
  userId        Int
  user          User         @relation(fields: [userId], references: [id])
  fecha         DateTime     @default(now())
}

// ---------- Control ----------
model AuditLog {
  id        Int      @id @default(autoincrement())
  userId    Int?
  user      User?    @relation(fields: [userId], references: [id])
  accion    String
  entidad   String
  entidadId Int?
  detalle   String? // JSON serializado
  fecha     DateTime @default(now())

  @@index([entidad, entidadId])
  @@index([fecha])
}
```

- [ ] **Step 4: Generar cliente y crear BD de desarrollo**

```bash
npx prisma generate
npx prisma db push
```
Expected: "Your database is now in sync with your Prisma schema" y cliente generado.

- [ ] **Step 5: `db.ts` y `hash.ts`**

`src/lib/db.ts`:
```ts
import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient };

export const db = g.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") g.prisma = db;
```

`src/lib/hash.ts`:
```ts
import bcrypt from "bcryptjs";

const COSTO = process.env.NODE_ENV === "test" ? 4 : 10;

export const hashPassword = (password: string) => bcrypt.hash(password, COSTO);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);
```

- [ ] **Step 6: Seed**

`prisma/seed-base.ts`:
```ts
import type { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/hash";

export const ROLES_BASE = ["ADMIN", "VENDEDOR", "INVENTARIO"] as const;

export const CATEGORIAS_BASE = [
  "Cuadernos",
  "Lápices y esferos",
  "Papel y cartulina",
  "Colores y marcadores",
  "Útiles escolares",
  "Oficina",
  "Arte y manualidades",
  "Pegantes y cintas",
  "Impresión y copias",
  "Otros",
] as const;

export async function sembrarBase(db: PrismaClient) {
  for (const nombre of ROLES_BASE) {
    await db.role.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }
  for (const nombre of CATEGORIAS_BASE) {
    await db.category.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }
}

/** Crea el administrador inicial. Devuelve true si lo creó, false si ya existía. */
export async function sembrarAdmin(
  db: PrismaClient,
  datos: { nombre: string; email: string; password: string },
) {
  const email = datos.email.trim().toLowerCase();
  if (await db.user.findUnique({ where: { email } })) return false;
  const role = await db.role.findUniqueOrThrow({ where: { nombre: "ADMIN" } });
  await db.user.create({
    data: { nombre: datos.nombre, email, passwordHash: await hashPassword(datos.password), roleId: role.id },
  });
  return true;
}
```

`prisma/seed.ts`:
```ts
import { PrismaClient } from "@prisma/client";
import { sembrarAdmin, sembrarBase } from "./seed-base";

const db = new PrismaClient();

async function main() {
  await sembrarBase(db);
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@supermu.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin12345";
  const creado = await sembrarAdmin(db, { nombre: "Administrador", email, password });
  console.log(creado ? `Administrador creado: ${email} (cambia la contraseña)` : "El administrador ya existía");
}

main().finally(() => db.$disconnect());
```

- [ ] **Step 7: Helpers de prueba**

`tests/helpers.ts`:
```ts
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/hash";
import { COOKIE_NAME, firmarToken } from "@/lib/token";
import { sembrarBase } from "../prisma/seed-base";

export async function resetDb() {
  await db.$transaction([
    db.auditLog.deleteMany(),
    db.salePayment.deleteMany(),
    db.saleItem.deleteMany(),
    db.sale.deleteMany(),
    db.cashEntry.deleteMany(),
    db.cashSession.deleteMany(),
    db.purchasePayment.deleteMany(),
    db.purchaseItem.deleteMany(),
    db.purchase.deleteMany(),
    db.inventoryMovement.deleteMany(),
    db.product.deleteMany(),
    db.supplier.deleteMany(),
    db.category.deleteMany(),
    db.user.deleteMany(),
    db.role.deleteMany(),
  ]);
  await sembrarBase(db);
}

export async function crearUsuario(
  rol: "ADMIN" | "VENDEDOR" | "INVENTARIO",
  email = `${rol.toLowerCase()}@test.com`,
  password = "Clave1234",
) {
  const role = await db.role.findUniqueOrThrow({ where: { nombre: rol } });
  return db.user.create({
    data: { nombre: `Test ${rol}`, email, passwordHash: await hashPassword(password), roleId: role.id },
    include: { role: true },
  });
}

export async function cookieDe(user: { id: number; nombre: string; role: { nombre: string } }) {
  const token = await firmarToken({ uid: user.id, rol: user.role.nombre, nombre: user.nombre });
  return `${COOKIE_NAME}=${token}`;
}

export function peticion(url: string, opts: { method?: string; body?: unknown; cookie?: string } = {}) {
  return new NextRequest(`http://localhost${url}`, {
    method: opts.method ?? "GET",
    headers: { "content-type": "application/json", ...(opts.cookie ? { cookie: opts.cookie } : {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}
```

`tests/helpers.ts` importa `@/lib/token` (Task 4). Para que esta tarea pase, crear ya `src/lib/token.ts` con el contenido del Task 4 Step 3 (el test de token se escribe en Task 4).

- [ ] **Step 8: Crear `src/lib/token.ts` (adelantado)**

```ts
import { SignJWT, jwtVerify } from "jose";

export const COOKIE_NAME = "mu_session";
export const SESSION_HORAS = 8;

export type SesionPayload = { uid: number; rol: string; nombre: string };

function clave() {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto || secreto.length < 32) throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
  return new TextEncoder().encode(secreto);
}

export async function firmarToken(payload: SesionPayload) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HORAS}h`)
    .sign(clave());
}

export async function verificarToken(token: string | undefined): Promise<SesionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave());
    if (typeof payload.uid !== "number" || typeof payload.rol !== "string" || typeof payload.nombre !== "string") {
      return null;
    }
    return { uid: payload.uid, rol: payload.rol, nombre: payload.nombre };
  } catch {
    return null;
  }
}
```

- [ ] **Step 9: Ejecutar tests y limpiar el smoke test**

```bash
git rm -f tests/smoke.test.ts
npx vitest run tests/seed.test.ts
```
Expected: PASS (2 tests).

- [ ] **Step 10: Sembrar la BD de desarrollo**

Run: `npm run db:seed`
Expected: "Administrador creado: admin@supermu.com (cambia la contraseña)". Repetirlo imprime "El administrador ya existía".

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: esquema de 15 tablas, seed (roles, categorias, admin) y helpers de prueba

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Librerías base (dinero, permisos, menú, token)

**Files:**
- Create: `src/lib/money.ts`, `src/lib/permisos.ts`, `src/lib/menu.ts`, `tests/lib/money.test.ts`, `tests/lib/permisos.test.ts`, `tests/lib/menu.test.ts`, `tests/lib/token.test.ts`

**Interfaces:**
- Produces:
  - `formatCOP(valor: number): string`, `parseCOP(texto: string): number`
  - `ROLES`, `type RolNombre`, `PERMISOS`, `type Permiso`, `tienePermiso(rol: string, permiso: Permiso): boolean`, `permisosDe(rol: string): Permiso[]`, `ETIQUETA_ROL: Record<string,string>`
  - `type IconoMenu`, `type ItemMenu {label, href, permiso}`, `type SeccionMenu {id, label, icono, items}`, `MENU`, `menuPara(rol): SeccionMenu[]`, `rutaInicio(rol): string`, `itemParaRuta(pathname): ItemMenu | undefined`

- [ ] **Step 1: Escribir las pruebas que fallan**

`tests/lib/money.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { formatCOP, parseCOP } from "@/lib/money";

describe("dinero COP", () => {
  it("formatea con separador de miles y sin decimales", () => {
    expect(formatCOP(15000)).toMatch(/\$\s?15\.000/);
    expect(formatCOP(0)).toMatch(/\$\s?0/);
  });
  it("formatea negativos", () => {
    expect(formatCOP(-2500)).toMatch(/2\.500/);
  });
  it("parsea texto a entero", () => {
    expect(parseCOP("$ 15.000")).toBe(15000);
    expect(parseCOP("abc")).toBe(0);
    expect(parseCOP("")).toBe(0);
  });
});
```

`tests/lib/permisos.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { PERMISOS, permisosDe, tienePermiso } from "@/lib/permisos";

describe("permisos por rol", () => {
  it("ADMIN tiene todos", () => {
    for (const p of PERMISOS) expect(tienePermiso("ADMIN", p)).toBe(true);
  });
  it("VENDEDOR vende y opera caja, pero no anula ni administra", () => {
    expect(tienePermiso("VENDEDOR", "ventas.crear")).toBe(true);
    expect(tienePermiso("VENDEDOR", "caja.operar")).toBe(true);
    expect(tienePermiso("VENDEDOR", "productos.ver")).toBe(true);
    expect(tienePermiso("VENDEDOR", "ventas.anular")).toBe(false);
    expect(tienePermiso("VENDEDOR", "admin.usuarios")).toBe(false);
    expect(tienePermiso("VENDEDOR", "reportes.ver")).toBe(false);
  });
  it("INVENTARIO gestiona stock y compras, pero no vende ni ve reportes", () => {
    expect(tienePermiso("INVENTARIO", "productos.editar")).toBe(true);
    expect(tienePermiso("INVENTARIO", "compras.gestionar")).toBe(true);
    expect(tienePermiso("INVENTARIO", "ventas.crear")).toBe(false);
    expect(tienePermiso("INVENTARIO", "caja.operar")).toBe(false);
    expect(tienePermiso("INVENTARIO", "reportes.ver")).toBe(false);
  });
  it("un rol desconocido no tiene nada", () => {
    expect(tienePermiso("HACKER", "productos.ver")).toBe(false);
    expect(permisosDe("HACKER")).toEqual([]);
  });
});
```

`tests/lib/menu.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { itemParaRuta, menuPara, rutaInicio } from "@/lib/menu";

const ids = (rol: string) => menuPara(rol).map((s) => s.id);

describe("menú por rol", () => {
  it("ADMIN ve las 7 secciones", () => {
    expect(ids("ADMIN")).toEqual(["dashboard", "ventas", "inventario", "compras", "caja", "reportes", "admin"]);
  });
  it("VENDEDOR ve ventas, productos y caja, nada de administración", () => {
    expect(ids("VENDEDOR")).toEqual(["ventas", "inventario", "caja"]);
    const inv = menuPara("VENDEDOR").find((s) => s.id === "inventario")!;
    expect(inv.items.map((i) => i.label)).toEqual(["Productos"]);
  });
  it("INVENTARIO ve inventario y compras", () => {
    expect(ids("INVENTARIO")).toEqual(["inventario", "compras"]);
  });
  it("cada rol tiene ruta de inicio", () => {
    expect(rutaInicio("ADMIN")).toBe("/dashboard");
    expect(rutaInicio("VENDEDOR")).toBe("/ventas/nueva");
    expect(rutaInicio("INVENTARIO")).toBe("/inventario/productos");
  });
  it("itemParaRuta elige la coincidencia más específica", () => {
    expect(itemParaRuta("/ventas/nueva")?.href).toBe("/ventas/nueva");
    expect(itemParaRuta("/ventas/12")?.href).toBe("/ventas");
    expect(itemParaRuta("/nada")).toBeUndefined();
  });
});
```

`tests/lib/token.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { firmarToken, verificarToken } from "@/lib/token";

describe("token de sesión", () => {
  it("firma y verifica", async () => {
    const t = await firmarToken({ uid: 7, rol: "ADMIN", nombre: "Ana" });
    expect(await verificarToken(t)).toEqual({ uid: 7, rol: "ADMIN", nombre: "Ana" });
  });
  it("rechaza ausente, basura y manipulado", async () => {
    expect(await verificarToken(undefined)).toBeNull();
    expect(await verificarToken("basura")).toBeNull();
    const t = await firmarToken({ uid: 1, rol: "VENDEDOR", nombre: "X" });
    const manipulado = t.slice(0, -3) + (t.endsWith("aaa") ? "bbb" : "aaa");
    expect(await verificarToken(manipulado)).toBeNull();
  });
  it("rechaza un token firmado con otro secreto", async () => {
    const t = await firmarToken({ uid: 1, rol: "ADMIN", nombre: "X" });
    const original = process.env.SESSION_SECRET;
    process.env.SESSION_SECRET = "otro-secreto-otro-secreto-otro-secreto-999";
    try {
      expect(await verificarToken(t)).toBeNull();
    } finally {
      process.env.SESSION_SECRET = original;
    }
  });
});
```

- [ ] **Step 2: Ejecutar para verificar que fallan**

Run: `npx vitest run tests/lib`
Expected: FAIL en money, permisos y menu (módulos inexistentes); token ya existe y debe pasar.

- [ ] **Step 3: Implementar `money.ts`**

```ts
const formato = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export const formatCOP = (valor: number) => formato.format(valor);

export function parseCOP(texto: string): number {
  const digitos = texto.replace(/\D/g, "");
  return digitos ? Number(digitos) : 0;
}
```

- [ ] **Step 4: Implementar `permisos.ts`**

```ts
export const ROLES = ["ADMIN", "VENDEDOR", "INVENTARIO"] as const;
export type RolNombre = (typeof ROLES)[number];

export const PERMISOS = [
  "dashboard.ver",
  "ventas.crear",
  "ventas.ver_propias",
  "ventas.ver_todas",
  "ventas.anular",
  "productos.ver",
  "productos.editar",
  "inventario.gestionar",
  "compras.gestionar",
  "proveedores.gestionar",
  "caja.operar",
  "gastos.gestionar",
  "reportes.ver",
  "admin.usuarios",
  "admin.auditoria",
] as const;
export type Permiso = (typeof PERMISOS)[number];

const POR_ROL: Record<RolNombre, readonly Permiso[]> = {
  ADMIN: PERMISOS,
  VENDEDOR: ["ventas.crear", "ventas.ver_propias", "productos.ver", "caja.operar"],
  INVENTARIO: ["productos.ver", "productos.editar", "inventario.gestionar", "compras.gestionar", "proveedores.gestionar"],
};

export const ETIQUETA_ROL: Record<string, string> = {
  ADMIN: "Administrador",
  VENDEDOR: "Vendedor",
  INVENTARIO: "Inventario",
};

export function permisosDe(rol: string): Permiso[] {
  return [...(POR_ROL[rol as RolNombre] ?? [])];
}

export function tienePermiso(rol: string, permiso: Permiso): boolean {
  return permisosDe(rol).includes(permiso);
}
```

- [ ] **Step 5: Implementar `menu.ts`**

```ts
import { tienePermiso, type Permiso } from "./permisos";

export type IconoMenu = "dashboard" | "ventas" | "inventario" | "compras" | "caja" | "reportes" | "admin";
export type ItemMenu = { label: string; href: string; permiso: Permiso };
export type SeccionMenu = { id: string; label: string; icono: IconoMenu; items: ItemMenu[] };

export const MENU: SeccionMenu[] = [
  { id: "dashboard", label: "Dashboard", icono: "dashboard", items: [{ label: "Dashboard", href: "/dashboard", permiso: "dashboard.ver" }] },
  {
    id: "ventas", label: "Ventas", icono: "ventas",
    items: [
      { label: "Nueva venta", href: "/ventas/nueva", permiso: "ventas.crear" },
      { label: "Historial", href: "/ventas", permiso: "ventas.ver_propias" },
    ],
  },
  {
    id: "inventario", label: "Inventario", icono: "inventario",
    items: [
      { label: "Productos", href: "/inventario/productos", permiso: "productos.ver" },
      { label: "Movimientos", href: "/inventario/movimientos", permiso: "inventario.gestionar" },
      { label: "Alertas", href: "/inventario/alertas", permiso: "inventario.gestionar" },
    ],
  },
  {
    id: "compras", label: "Compras", icono: "compras",
    items: [
      { label: "Nueva compra", href: "/compras/nueva", permiso: "compras.gestionar" },
      { label: "Historial", href: "/compras", permiso: "compras.gestionar" },
      { label: "Proveedores", href: "/compras/proveedores", permiso: "proveedores.gestionar" },
    ],
  },
  {
    id: "caja", label: "Caja", icono: "caja",
    items: [
      { label: "Caja actual", href: "/caja", permiso: "caja.operar" },
      { label: "Gastos", href: "/caja/gastos", permiso: "gastos.gestionar" },
      { label: "Cierres", href: "/caja/cierres", permiso: "caja.operar" },
    ],
  },
  { id: "reportes", label: "Reportes", icono: "reportes", items: [{ label: "Reportes", href: "/reportes", permiso: "reportes.ver" }] },
  {
    id: "admin", label: "Administración", icono: "admin",
    items: [
      { label: "Usuarios", href: "/admin/usuarios", permiso: "admin.usuarios" },
      { label: "Auditoría", href: "/admin/auditoria", permiso: "admin.auditoria" },
    ],
  },
];

export function menuPara(rol: string): SeccionMenu[] {
  return MENU.map((s) => ({ ...s, items: s.items.filter((i) => tienePermiso(rol, i.permiso)) })).filter(
    (s) => s.items.length > 0,
  );
}

export function rutaInicio(rol: string): string {
  return menuPara(rol)[0]?.items[0]?.href ?? "/login";
}

export function itemParaRuta(pathname: string): ItemMenu | undefined {
  return MENU.flatMap((s) => s.items)
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
```

- [ ] **Step 6: Ejecutar**

Run: `npx vitest run tests/lib`
Expected: PASS (todas).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: utilidades de dinero, permisos por rol, menu y token de sesion

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Autenticación (servicio, API y guard)

**Files:**
- Create: `src/lib/api.ts`, `src/lib/cookie.ts`, `src/lib/guard.ts`, `src/lib/session.ts`, `src/lib/audit.ts`, `src/modules/auth/schema.ts`, `src/modules/auth/service.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/me/route.ts`, `tests/auth.test.ts`

**Interfaces:**
- Consumes: `db`, `hashPassword/verifyPassword`, `firmarToken/verificarToken/COOKIE_NAME/SESSION_HORAS`, `permisosDe/tienePermiso`.
- Produces:
  - `class ApiError(status: number, message: string)`; `conApi(handler)`; `leerJson(req): Promise<unknown>`
  - `requireUser(req: NextRequest, permiso?: Permiso)` → usuario Prisma con `role` (lanza `ApiError` 401/403)
  - `getUsuarioActual()` → usuario con `role` o `null` (para páginas)
  - `aplicarSesion(res, token)`, `limpiarSesion(res)`
  - `registrarAuditoria(cliente, {userId?, accion, entidad, entidadId?, detalle?})`
  - `normalizarEmail(e)`, `iniciarSesion(email, password)` → `{ token, user: {id, nombre, email, rol} }`; `loginSchema`

- [ ] **Step 1: Escribir las pruebas que fallan**

`tests/auth.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const credenciales = (email: string, password: string) =>
  peticion("/api/auth/login", { method: "POST", body: { email, password } });

describe("login", () => {
  beforeEach(resetDb);

  it("inicia sesión y entrega cookie httpOnly", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const res = await login(credenciales("admin@test.com", "Clave1234"));
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("mu_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    const body = await res.json();
    expect(body.user).toMatchObject({ email: "admin@test.com", rol: "ADMIN" });
    expect(JSON.stringify(body)).not.toContain("passwordHash");
  });

  it("normaliza el correo (mayúsculas y espacios)", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const res = await login(credenciales("  ADMIN@Test.com ", "Clave1234"));
    expect(res.status).toBe(200);
  });

  it("da el mismo error para contraseña mala y correo inexistente", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    const malaClave = await login(credenciales("admin@test.com", "incorrecta"));
    const noExiste = await login(credenciales("nadie@test.com", "Clave1234"));
    expect(malaClave.status).toBe(401);
    expect(noExiste.status).toBe(401);
    expect((await malaClave.json()).error).toBe((await noExiste.json()).error);
  });

  it("bloquea tras 5 intentos fallidos, incluso con la clave correcta", async () => {
    await crearUsuario("VENDEDOR", "v@test.com", "Clave1234");
    for (let i = 0; i < 5; i++) await login(credenciales("v@test.com", "mala"));
    const res = await login(credenciales("v@test.com", "Clave1234"));
    expect(res.status).toBe(423);
  });

  it("un login correcto reinicia el contador de fallos", async () => {
    await crearUsuario("VENDEDOR", "v@test.com", "Clave1234");
    for (let i = 0; i < 3; i++) await login(credenciales("v@test.com", "mala"));
    expect((await login(credenciales("v@test.com", "Clave1234"))).status).toBe(200);
    const u = await db.user.findUniqueOrThrow({ where: { email: "v@test.com" } });
    expect(u.intentosFallidos).toBe(0);
  });

  it("no deja entrar a un usuario desactivado", async () => {
    const u = await crearUsuario("VENDEDOR", "v@test.com", "Clave1234");
    await db.user.update({ where: { id: u.id }, data: { activo: false } });
    expect((await login(credenciales("v@test.com", "Clave1234"))).status).toBe(403);
  });

  it("valida el cuerpo con Zod (400, no 500)", async () => {
    const res = await login(peticion("/api/auth/login", { method: "POST", body: { email: "no-es-correo" } }));
    expect(res.status).toBe(400);
  });

  it("registra el login en la auditoría", async () => {
    await crearUsuario("ADMIN", "admin@test.com", "Clave1234");
    await login(credenciales("admin@test.com", "Clave1234"));
    expect(await db.auditLog.count({ where: { accion: "LOGIN" } })).toBe(1);
  });
});

describe("/api/auth/me y logout", () => {
  beforeEach(resetDb);

  it("devuelve el usuario y sus permisos con sesión válida", async () => {
    const u = await crearUsuario("VENDEDOR");
    const res = await me(peticion("/api/auth/me", { cookie: await cookieDe(u) }));
    expect(res.status).toBe(200);
    const { user } = await res.json();
    expect(user.rol).toBe("VENDEDOR");
    expect(user.permisos).toContain("ventas.crear");
    expect(user.permisos).not.toContain("admin.usuarios");
  });

  it("401 sin cookie y con cookie manipulada", async () => {
    expect((await me(peticion("/api/auth/me"))).status).toBe(401);
    expect((await me(peticion("/api/auth/me", { cookie: "mu_session=basura" }))).status).toBe(401);
  });

  it("401 si el usuario fue desactivado aunque su cookie siga vigente", async () => {
    const u = await crearUsuario("VENDEDOR");
    const cookie = await cookieDe(u);
    await db.user.update({ where: { id: u.id }, data: { activo: false } });
    expect((await me(peticion("/api/auth/me", { cookie }))).status).toBe(401);
  });

  it("logout limpia la cookie", async () => {
    const res = await logout(peticion("/api/auth/logout", { method: "POST" }));
    expect(res.status).toBe(200);
    const cookie = (res.headers.get("set-cookie") ?? "").toLowerCase();
    expect(cookie).toContain("mu_session=;");
    expect(cookie).toContain("max-age=0");
  });
});
```

- [ ] **Step 2: Ejecutar para verificar que falla**

Run: `npx vitest run tests/auth.test.ts`
Expected: FAIL (no existen las rutas).

- [ ] **Step 3: Infraestructura de API**

`src/lib/api.ts`:
```ts
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function conApi<A extends unknown[]>(handler: (req: NextRequest, ...args: A) => Promise<Response>) {
  return async (req: NextRequest, ...args: A): Promise<Response> => {
    try {
      return await handler(req, ...args);
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        return NextResponse.json(
          { error: e.issues[0]?.message ?? "Datos inválidos", campos: e.flatten().fieldErrors },
          { status: 400 },
        );
      }
      console.error(e);
      return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
  };
}

export async function leerJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Cuerpo JSON inválido");
  }
}
```

`src/lib/cookie.ts`:
```ts
import type { NextResponse } from "next/server";
import { COOKIE_NAME, SESSION_HORAS } from "./token";

const base = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function aplicarSesion(res: NextResponse, token: string) {
  res.cookies.set({ name: COOKIE_NAME, value: token, maxAge: SESSION_HORAS * 3600, ...base });
}

export function limpiarSesion(res: NextResponse) {
  res.cookies.set({ name: COOKIE_NAME, value: "", maxAge: 0, ...base });
}
```

`src/lib/guard.ts`:
```ts
import type { NextRequest } from "next/server";
import { ApiError } from "./api";
import { db } from "./db";
import { tienePermiso, type Permiso } from "./permisos";
import { COOKIE_NAME, verificarToken } from "./token";

/** Exige sesión válida (y permiso opcional). Recarga el usuario para respetar desactivaciones. */
export async function requireUser(req: NextRequest, permiso?: Permiso) {
  const sesion = await verificarToken(req.cookies.get(COOKIE_NAME)?.value);
  if (!sesion) throw new ApiError(401, "No autenticado");
  const user = await db.user.findUnique({ where: { id: sesion.uid }, include: { role: true } });
  if (!user || !user.activo) throw new ApiError(401, "No autenticado");
  if (permiso && !tienePermiso(user.role.nombre, permiso)) {
    throw new ApiError(403, "No tienes permiso para realizar esta acción");
  }
  return user;
}
```

`src/lib/session.ts`:
```ts
import { cookies } from "next/headers";
import { db } from "./db";
import { COOKIE_NAME, verificarToken } from "./token";

/** Para páginas (server components): usuario activo de la sesión o null. */
export async function getUsuarioActual() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const sesion = await verificarToken(token);
  if (!sesion) return null;
  const user = await db.user.findUnique({ where: { id: sesion.uid }, include: { role: true } });
  return user && user.activo ? user : null;
}
```

`src/lib/audit.ts`:
```ts
import type { Prisma, PrismaClient } from "@prisma/client";

type Cliente = PrismaClient | Prisma.TransactionClient;

export async function registrarAuditoria(
  cliente: Cliente,
  e: { userId?: number | null; accion: string; entidad: string; entidadId?: number | null; detalle?: unknown },
) {
  await cliente.auditLog.create({
    data: {
      userId: e.userId ?? null,
      accion: e.accion,
      entidad: e.entidad,
      entidadId: e.entidadId ?? null,
      detalle: e.detalle === undefined ? null : JSON.stringify(e.detalle),
    },
  });
}
```

- [ ] **Step 4: Módulo de auth**

`src/modules/auth/schema.ts`:
```ts
import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Escribe un correo válido"),
  password: z.string().min(1, "Escribe tu contraseña"),
});
export type LoginInput = z.infer<typeof loginSchema>;
```

`src/modules/auth/service.ts`:
```ts
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/hash";
import { firmarToken } from "@/lib/token";

const MAX_INTENTOS = 5;
const BLOQUEO_MINUTOS = 15;
const MENSAJE_CREDENCIALES = "Correo o contraseña incorrectos";

export const normalizarEmail = (email: string) => email.trim().toLowerCase();

let hashFalso: Promise<string> | null = null;
const obtenerHashFalso = () => (hashFalso ??= hashPassword("contraseña-falsa"));

export async function iniciarSesion(emailCrudo: string, password: string) {
  const email = normalizarEmail(emailCrudo);
  const user = await db.user.findUnique({ where: { email }, include: { role: true } });

  if (!user) {
    await verifyPassword(password, await obtenerHashFalso()); // mismo costo que un login real
    throw new ApiError(401, MENSAJE_CREDENCIALES);
  }

  if (user.bloqueadoHasta && user.bloqueadoHasta > new Date()) {
    throw new ApiError(423, "Cuenta bloqueada temporalmente por demasiados intentos. Intenta en unos minutos");
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    const intentos = user.intentosFallidos + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    await db.user.update({
      where: { id: user.id },
      data: {
        intentosFallidos: bloquear ? 0 : intentos,
        bloqueadoHasta: bloquear ? new Date(Date.now() + BLOQUEO_MINUTOS * 60_000) : null,
      },
    });
    throw new ApiError(401, MENSAJE_CREDENCIALES);
  }

  if (!user.activo) throw new ApiError(403, "Tu usuario está desactivado. Habla con el administrador");

  await db.user.update({ where: { id: user.id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
  await registrarAuditoria(db, { userId: user.id, accion: "LOGIN", entidad: "User", entidadId: user.id });

  const token = await firmarToken({ uid: user.id, rol: user.role.nombre, nombre: user.nombre });
  return { token, user: { id: user.id, nombre: user.nombre, email: user.email, rol: user.role.nombre } };
}
```

- [ ] **Step 5: Rutas**

`src/app/api/auth/login/route.ts`:
```ts
import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { aplicarSesion } from "@/lib/cookie";
import { loginSchema } from "@/modules/auth/schema";
import { iniciarSesion } from "@/modules/auth/service";

export const POST = conApi(async (req) => {
  const { email, password } = loginSchema.parse(await leerJson(req));
  const { token, user } = await iniciarSesion(email, password);
  const res = NextResponse.json({ user });
  aplicarSesion(res, token);
  return res;
});
```

`src/app/api/auth/logout/route.ts`:
```ts
import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { limpiarSesion } from "@/lib/cookie";

export const POST = conApi(async () => {
  const res = NextResponse.json({ ok: true });
  limpiarSesion(res);
  return res;
});
```

`src/app/api/auth/me/route.ts`:
```ts
import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { permisosDe } from "@/lib/permisos";

export const GET = conApi(async (req) => {
  const u = await requireUser(req);
  return NextResponse.json({
    user: { id: u.id, nombre: u.nombre, email: u.email, rol: u.role.nombre, permisos: permisosDe(u.role.nombre) },
  });
});
```

- [ ] **Step 6: Ejecutar**

Run: `npx vitest run tests/auth.test.ts`
Expected: PASS (12 tests).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: login con bloqueo por intentos, sesion por cookie httpOnly y guard de permisos

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Usuarios y roles (servicio y API)

**Files:**
- Create: `src/modules/usuarios/schema.ts`, `src/modules/usuarios/service.ts`, `src/app/api/users/route.ts`, `src/app/api/users/[id]/route.ts`, `src/app/api/roles/route.ts`, `tests/usuarios.test.ts`

**Interfaces:**
- Consumes: `requireUser`, `conApi`, `leerJson`, `ApiError`, `registrarAuditoria`, `hashPassword`, `normalizarEmail`.
- Produces:
  - `crearUsuarioSchema`, `actualizarUsuarioSchema`, tipos `CrearUsuarioInput`, `ActualizarUsuarioInput`
  - `usuarioSelect`, `listarUsuarios()`, `listarRoles()`, `crearUsuario(actorId, input)`, `actualizarUsuario(actorId, id, input)`
  - Forma de usuario público: `{ id, nombre, email, activo, createdAt, role: { id, nombre } }` (nunca `passwordHash`)
  - API: `GET/POST /api/users`, `PATCH /api/users/:id`, `GET /api/roles` (todas con permiso `admin.usuarios`)

- [ ] **Step 1: Escribir las pruebas que fallan**

`tests/usuarios.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/hash";
import { GET as listar, POST as crear } from "@/app/api/users/route";
import { PATCH as actualizar } from "@/app/api/users/[id]/route";
import { GET as roles } from "@/app/api/roles/route";
import { cookieDe, crearUsuario, peticion, resetDb } from "./helpers";

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

async function rolId(nombre: string) {
  return (await db.role.findUniqueOrThrow({ where: { nombre } })).id;
}

describe("permisos de /api/users y /api/roles", () => {
  beforeEach(resetDb);

  it("401 sin sesión, 403 para VENDEDOR e INVENTARIO, 200 para ADMIN", async () => {
    const admin = await crearUsuario("ADMIN");
    const vend = await crearUsuario("VENDEDOR");
    const inv = await crearUsuario("INVENTARIO");
    expect((await listar(peticion("/api/users"))).status).toBe(401);
    expect((await listar(peticion("/api/users", { cookie: await cookieDe(vend) }))).status).toBe(403);
    expect((await listar(peticion("/api/users", { cookie: await cookieDe(inv) }))).status).toBe(403);
    expect((await roles(peticion("/api/roles", { cookie: await cookieDe(vend) }))).status).toBe(403);
    const res = await listar(peticion("/api/users", { cookie: await cookieDe(admin) }));
    expect(res.status).toBe(200);
    const { users } = await res.json();
    expect(users).toHaveLength(3);
    expect(JSON.stringify(users)).not.toContain("passwordHash");
  });

  it("lista los 3 roles", async () => {
    const admin = await crearUsuario("ADMIN");
    const res = await roles(peticion("/api/roles", { cookie: await cookieDe(admin) }));
    const { roles: lista } = await res.json();
    expect(lista.map((r: { nombre: string }) => r.nombre)).toEqual(["ADMIN", "VENDEDOR", "INVENTARIO"]);
  });
});

describe("crear usuario", () => {
  beforeEach(resetDb);

  it("crea con hash, correo normalizado y auditoría", async () => {
    const admin = await crearUsuario("ADMIN");
    const res = await crear(
      peticion("/api/users", {
        method: "POST",
        cookie: await cookieDe(admin),
        body: { nombre: "Laura", email: " Laura@SuperMU.com ", password: "Segura1234", roleId: await rolId("VENDEDOR") },
      }),
    );
    expect(res.status).toBe(201);
    const { user } = await res.json();
    expect(user).toMatchObject({ nombre: "Laura", email: "laura@supermu.com", activo: true });
    expect(user.role.nombre).toBe("VENDEDOR");
    const guardado = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(guardado.passwordHash).not.toBe("Segura1234");
    expect(await verifyPassword("Segura1234", guardado.passwordHash)).toBe(true);
    expect(await db.auditLog.count({ where: { accion: "USUARIO_CREADO", entidadId: user.id } })).toBe(1);
  });

  it("rechaza contraseña corta, correo repetido (sin importar mayúsculas) y rol inexistente", async () => {
    const admin = await crearUsuario("ADMIN", "admin@test.com");
    const cookie = await cookieDe(admin);
    const roleId = await rolId("VENDEDOR");
    const base = { nombre: "Laura", email: "laura@test.com", password: "Segura1234", roleId };

    const corta = await crear(peticion("/api/users", { method: "POST", cookie, body: { ...base, password: "123" } }));
    expect(corta.status).toBe(400);
    expect((await corta.json()).error).toMatch(/8 caracteres/);

    const repetido = await crear(peticion("/api/users", { method: "POST", cookie, body: { ...base, email: "ADMIN@test.com" } }));
    expect(repetido.status).toBe(409);

    const rolMalo = await crear(peticion("/api/users", { method: "POST", cookie, body: { ...base, roleId: 9999 } }));
    expect(rolMalo.status).toBe(400);
  });
});

describe("actualizar usuario", () => {
  beforeEach(resetDb);

  it("cambia nombre, rol y estado, y resetea contraseña con hash", async () => {
    const admin = await crearUsuario("ADMIN");
    const vend = await crearUsuario("VENDEDOR");
    const cookie = await cookieDe(admin);
    const res = await actualizar(
      peticion(`/api/users/${vend.id}`, {
        method: "PATCH",
        cookie,
        body: { nombre: "Nuevo Nombre", roleId: await rolId("INVENTARIO"), password: "OtraClave99" },
      }),
      ctx(vend.id),
    );
    expect(res.status).toBe(200);
    const { user } = await res.json();
    expect(user.nombre).toBe("Nuevo Nombre");
    expect(user.role.nombre).toBe("INVENTARIO");
    const db1 = await db.user.findUniqueOrThrow({ where: { id: vend.id } });
    expect(await verifyPassword("OtraClave99", db1.passwordHash)).toBe(true);

    const off = await actualizar(
      peticion(`/api/users/${vend.id}`, { method: "PATCH", cookie, body: { activo: false } }),
      ctx(vend.id),
    );
    expect((await off.json()).user.activo).toBe(false);
    expect(await db.auditLog.count({ where: { entidad: "User", entidadId: vend.id } })).toBeGreaterThanOrEqual(2);
  });

  it("no deja desactivar ni bajar de rol al último administrador activo", async () => {
    const admin = await crearUsuario("ADMIN");
    const cookie = await cookieDe(admin);
    const desactivar = await actualizar(
      peticion(`/api/users/${admin.id}`, { method: "PATCH", cookie, body: { activo: false } }),
      ctx(admin.id),
    );
    expect(desactivar.status).toBe(409);
    const bajar = await actualizar(
      peticion(`/api/users/${admin.id}`, { method: "PATCH", cookie, body: { roleId: await rolId("VENDEDOR") } }),
      ctx(admin.id),
    );
    expect(bajar.status).toBe(409);
    expect((await db.user.findUniqueOrThrow({ where: { id: admin.id } })).activo).toBe(true);
  });

  it("permite desactivar un administrador si queda otro activo", async () => {
    const admin1 = await crearUsuario("ADMIN", "a1@test.com");
    const admin2 = await crearUsuario("ADMIN", "a2@test.com");
    const res = await actualizar(
      peticion(`/api/users/${admin2.id}`, { method: "PATCH", cookie: await cookieDe(admin1), body: { activo: false } }),
      ctx(admin2.id),
    );
    expect(res.status).toBe(200);
  });

  it("reactivar un usuario desbloquea su cuenta", async () => {
    const admin = await crearUsuario("ADMIN");
    const vend = await crearUsuario("VENDEDOR");
    await db.user.update({
      where: { id: vend.id },
      data: { activo: false, intentosFallidos: 3, bloqueadoHasta: new Date(Date.now() + 600_000) },
    });
    await actualizar(
      peticion(`/api/users/${vend.id}`, { method: "PATCH", cookie: await cookieDe(admin), body: { activo: true } }),
      ctx(vend.id),
    );
    const u = await db.user.findUniqueOrThrow({ where: { id: vend.id } });
    expect(u.intentosFallidos).toBe(0);
    expect(u.bloqueadoHasta).toBeNull();
  });

  it("400 con id inválido o cuerpo vacío, 404 si no existe", async () => {
    const admin = await crearUsuario("ADMIN");
    const cookie = await cookieDe(admin);
    expect((await actualizar(peticion("/api/users/abc", { method: "PATCH", cookie, body: { activo: true } }), ctx("abc"))).status).toBe(400);
    expect((await actualizar(peticion(`/api/users/${admin.id}`, { method: "PATCH", cookie, body: {} }), ctx(admin.id))).status).toBe(400);
    expect((await actualizar(peticion("/api/users/99999", { method: "PATCH", cookie, body: { activo: true } }), ctx(99999))).status).toBe(404);
  });
});
```

- [ ] **Step 2: Ejecutar para verificar que falla**

Run: `npx vitest run tests/usuarios.test.ts`
Expected: FAIL (rutas inexistentes).

- [ ] **Step 3: Schemas**

`src/modules/usuarios/schema.ts`:
```ts
import { z } from "zod";

const password = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "La contraseña es demasiado larga");

export const crearUsuarioSchema = z.object({
  nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
  email: z.string().trim().email("Escribe un correo válido"),
  password,
  roleId: z.number().int().positive("Elige un rol"),
});
export type CrearUsuarioInput = z.infer<typeof crearUsuarioSchema>;

export const actualizarUsuarioSchema = z
  .object({
    nombre: z.string().trim().min(2, "El nombre es muy corto").max(80, "El nombre es muy largo"),
    roleId: z.number().int().positive("Elige un rol"),
    activo: z.boolean(),
    password,
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, "No hay nada que actualizar");
export type ActualizarUsuarioInput = z.infer<typeof actualizarUsuarioSchema>;
```

- [ ] **Step 4: Servicio**

`src/modules/usuarios/service.ts`:
```ts
import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { registrarAuditoria } from "@/lib/audit";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/hash";
import { normalizarEmail } from "@/modules/auth/service";
import type { ActualizarUsuarioInput, CrearUsuarioInput } from "./schema";

export const usuarioSelect = {
  id: true,
  nombre: true,
  email: true,
  activo: true,
  createdAt: true,
  role: { select: { id: true, nombre: true } },
} satisfies Prisma.UserSelect;

export const listarUsuarios = () => db.user.findMany({ select: usuarioSelect, orderBy: { nombre: "asc" } });

export const listarRoles = () => db.role.findMany({ orderBy: { id: "asc" } });

export async function crearUsuario(actorId: number, input: CrearUsuarioInput) {
  const email = normalizarEmail(input.email);
  if (await db.user.findUnique({ where: { email } })) throw new ApiError(409, "Ya existe un usuario con ese correo");
  const role = await db.role.findUnique({ where: { id: input.roleId } });
  if (!role) throw new ApiError(400, "El rol elegido no existe");
  const passwordHash = await hashPassword(input.password);

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { nombre: input.nombre, email, passwordHash, roleId: role.id },
      select: usuarioSelect,
    });
    await registrarAuditoria(tx, {
      userId: actorId,
      accion: "USUARIO_CREADO",
      entidad: "User",
      entidadId: user.id,
      detalle: { email, rol: role.nombre },
    });
    return user;
  });
}

export async function actualizarUsuario(actorId: number, id: number, input: ActualizarUsuarioInput) {
  const actual = await db.user.findUnique({ where: { id }, include: { role: true } });
  if (!actual) throw new ApiError(404, "Usuario no encontrado");

  let rolDestino = actual.role;
  if (input.roleId !== undefined && input.roleId !== actual.roleId) {
    const nuevo = await db.role.findUnique({ where: { id: input.roleId } });
    if (!nuevo) throw new ApiError(400, "El rol elegido no existe");
    rolDestino = nuevo;
  }

  const dejaDeSerAdminActivo =
    actual.role.nombre === "ADMIN" && actual.activo && (input.activo === false || rolDestino.nombre !== "ADMIN");
  if (dejaDeSerAdminActivo) {
    const otros = await db.user.count({ where: { id: { not: id }, activo: true, role: { nombre: "ADMIN" } } });
    if (otros === 0) throw new ApiError(409, "Debe quedar al menos un administrador activo");
  }

  const data: Prisma.UserUncheckedUpdateInput = {};
  if (input.nombre !== undefined) data.nombre = input.nombre;
  if (input.roleId !== undefined) data.roleId = rolDestino.id;
  if (input.activo !== undefined) {
    data.activo = input.activo;
    if (input.activo) Object.assign(data, { intentosFallidos: 0, bloqueadoHasta: null });
  }
  if (input.password !== undefined) {
    data.passwordHash = await hashPassword(input.password);
    Object.assign(data, { intentosFallidos: 0, bloqueadoHasta: null });
  }

  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id }, data, select: usuarioSelect });
    await registrarAuditoria(tx, {
      userId: actorId,
      accion: "USUARIO_ACTUALIZADO",
      entidad: "User",
      entidadId: id,
      detalle: {
        nombre: input.nombre,
        rol: input.roleId !== undefined ? rolDestino.nombre : undefined,
        activo: input.activo,
        passwordReseteada: input.password !== undefined || undefined,
      },
    });
    return user;
  });
}
```

- [ ] **Step 5: Rutas**

`src/app/api/users/route.ts`:
```ts
import { NextResponse } from "next/server";
import { conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { crearUsuarioSchema } from "@/modules/usuarios/schema";
import { crearUsuario, listarUsuarios } from "@/modules/usuarios/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "admin.usuarios");
  return NextResponse.json({ users: await listarUsuarios() });
});

export const POST = conApi(async (req) => {
  const actor = await requireUser(req, "admin.usuarios");
  const input = crearUsuarioSchema.parse(await leerJson(req));
  return NextResponse.json({ user: await crearUsuario(actor.id, input) }, { status: 201 });
});
```

`src/app/api/users/[id]/route.ts`:
```ts
import { NextResponse } from "next/server";
import { ApiError, conApi, leerJson } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { actualizarUsuarioSchema } from "@/modules/usuarios/schema";
import { actualizarUsuario } from "@/modules/usuarios/service";

export const PATCH = conApi(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireUser(req, "admin.usuarios");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, "Id inválido");
  const input = actualizarUsuarioSchema.parse(await leerJson(req));
  return NextResponse.json({ user: await actualizarUsuario(actor.id, id, input) });
});
```

`src/app/api/roles/route.ts`:
```ts
import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { listarRoles } from "@/modules/usuarios/service";

export const GET = conApi(async (req) => {
  await requireUser(req, "admin.usuarios");
  return NextResponse.json({ roles: await listarRoles() });
});
```

- [ ] **Step 6: Ejecutar toda la suite**

Run: `npm test`
Expected: PASS (todas las pruebas de seed, lib, auth y usuarios).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: gestion de usuarios y roles (API, reglas del ultimo admin, auditoria)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Pantalla de login y middleware

**Files:**
- Create: `src/middleware.ts`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/login/LoginForm.tsx`
- Modify: `src/app/layout.tsx` (agregar `<Toaster />`)

**Interfaces:**
- Consumes: `getUsuarioActual`, `Logo`, `rutaInicio`, componentes shadcn (`Button`, `Input`, `Label`, `Sonner`).
- Produces: ruta `/login`; el middleware redirige a `/login` cualquier página sin token válido (excluye `/api`, estáticos y `/brand`).

- [ ] **Step 1: Middleware**

`src/middleware.ts`:
```ts
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, verificarToken } from "@/lib/token";

export async function middleware(req: NextRequest) {
  const sesion = await verificarToken(req.cookies.get(COOKIE_NAME)?.value);
  if (!sesion && req.nextUrl.pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|icon.svg|favicon.ico).*)"],
};
```

- [ ] **Step 2: Formulario**

`src/app/(auth)/login/LoginForm.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No se pudo iniciar sesión");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("No hay conexión con el servidor");
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">Correo</Label>
        <Input id="email" type="email" autoComplete="username" required autoFocus value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="tucorreo@supermu.com" className="h-11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input id="password" type="password" autoComplete="current-password" required value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="h-11" />
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={cargando} className="h-11 w-full text-base font-semibold">
        {cargando ? <Loader2 className="animate-spin" /> : null}
        {cargando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 3: Página de login**

`src/app/(auth)/login/page.tsx`:
```tsx
import { redirect } from "next/navigation";
import { Highlighter, NotebookPen, Paperclip, Pencil, Ruler, Scissors } from "lucide-react";
import { Logo } from "@/components/marca/Logo";
import { getUsuarioActual } from "@/lib/session";
import { LoginForm } from "./LoginForm";

const DECORACION = [
  { Icon: Pencil, pos: "left-[8%] top-[14%]", giro: "-rotate-12", tono: "bg-accent text-accent-foreground" },
  { Icon: Ruler, pos: "right-[10%] top-[22%]", giro: "rotate-6", tono: "bg-white/15 text-white" },
  { Icon: Scissors, pos: "left-[16%] top-[52%]", giro: "rotate-12", tono: "bg-coral text-white" },
  { Icon: NotebookPen, pos: "right-[14%] top-[58%]", giro: "-rotate-6", tono: "bg-white/15 text-white" },
  { Icon: Highlighter, pos: "left-[40%] top-[78%]", giro: "rotate-3", tono: "bg-mint text-foreground" },
  { Icon: Paperclip, pos: "right-[34%] top-[8%]", giro: "rotate-45", tono: "bg-white/15 text-white" },
];

export default async function LoginPage() {
  if (await getUsuarioActual()) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#4c1d95] via-primary to-[#7c3aed] lg:block">
        {DECORACION.map(({ Icon, pos, giro, tono }, i) => (
          <div key={i} className={`absolute ${pos} ${giro} ${tono} grid size-20 place-items-center rounded-3xl shadow-xl backdrop-blur`}>
            <Icon className="size-9" />
          </div>
        ))}
        <div className="absolute -bottom-24 -left-24 size-96 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative z-10 flex h-full flex-col justify-between p-12">
          <Logo size="lg" claro />
          <div className="max-w-md">
            <h2 className="text-5xl font-bold leading-tight text-white">
              Tu papelería, <span className="text-accent">bajo control.</span>
            </h2>
            <p className="mt-4 text-lg text-white/80">Vende, compra y mira cuánto ganas, todo en un solo lugar.</p>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo size="lg" />
          </div>
          <h1 className="text-3xl font-bold">¡Hola de nuevo!</h1>
          <p className="mb-8 mt-1 text-muted-foreground">Ingresa para abrir tu turno en Super MU.</p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
```

- [ ] **Step 4: Toaster global**

En `src/app/layout.tsx` importar `import { Toaster } from "@/components/ui/sonner";` y renderizar `<Toaster richColors position="top-right" />` dentro de `<body>` después de `{children}`.

- [ ] **Step 5: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores.

- [ ] **Step 6: Verificación manual**

Run: `npm run dev`, abrir `http://localhost:3000`.
Expected: redirige a `/login`; en escritorio se ve el panel violeta con íconos de papelería y el formulario; en móvil solo el formulario con el logo. Credenciales mal → mensaje en rojo. Credenciales `admin@supermu.com` / `Admin12345` → navega a `/` (la página temporal con el logo; se reemplaza en Task 8). Detener el servidor.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: pantalla de login con marca y middleware de sesion

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Layout de la app (menú lateral por rol), inicio y páginas "próximamente"

**Files:**
- Create: `src/components/layout/NavContenido.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/Topbar.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/dashboard/page.tsx`, `src/app/(app)/[...modulo]/page.tsx`
- Modify (reemplazar): `src/app/page.tsx`

**Interfaces:**
- Consumes: `getUsuarioActual`, `menuPara`, `rutaInicio`, `itemParaRuta`, `tienePermiso`, `ETIQUETA_ROL`, `Logo`, shadcn `Sheet`, `Button`, `Card`.
- Produces: shell con `<Sidebar secciones />` (escritorio) y `<Topbar nombre rol secciones />` (menú móvil con `Sheet`); `<NavContenido secciones onNavigate? />`; `/` redirige a la ruta de inicio del rol; `/dashboard` solo ADMIN; rutas aún no construidas muestran "Próximamente" respetando el permiso del ítem.

- [ ] **Step 1: `NavContenido`**

`src/components/layout/NavContenido.tsx`:
```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, LayoutDashboard, ShieldCheck, ShoppingCart, Truck, Wallet, type LucideIcon } from "lucide-react";
import type { IconoMenu, SeccionMenu } from "@/lib/menu";
import { cn } from "@/lib/utils";

const ICONOS: Record<IconoMenu, LucideIcon> = {
  dashboard: LayoutDashboard,
  ventas: ShoppingCart,
  inventario: Boxes,
  compras: Truck,
  caja: Wallet,
  reportes: BarChart3,
  admin: ShieldCheck,
};

export function NavContenido({ secciones, onNavigate }: { secciones: SeccionMenu[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const hrefs = secciones.flatMap((s) => s.items.map((i) => i.href));
  const activo = hrefs
    .filter((h) => pathname === h || pathname.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length)[0];

  const clase = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
      activo === href
        ? "bg-sidebar-primary text-accent-foreground shadow-sm"
        : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white",
    );

  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      {secciones.map((s) => {
        const Icono = ICONOS[s.icono];
        const unico = s.items.length === 1 && s.items[0].label === s.label;
        if (unico) {
          return (
            <Link key={s.id} href={s.items[0].href} onClick={onNavigate} className={clase(s.items[0].href)}>
              <Icono className="size-4.5" />
              {s.label}
            </Link>
          );
        }
        return (
          <div key={s.id} className="space-y-1">
            <p className="flex items-center gap-2 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
              <Icono className="size-3.5" />
              {s.label}
            </p>
            {s.items.map((i) => (
              <Link key={i.href} href={i.href} onClick={onNavigate} className={clase(i.href)}>
                <span className="ml-6">{i.label}</span>
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
```

- [ ] **Step 2: `Sidebar` y `Topbar`**

`src/components/layout/Sidebar.tsx`:
```tsx
import { Logo } from "@/components/marca/Logo";
import type { SeccionMenu } from "@/lib/menu";
import { NavContenido } from "./NavContenido";

export function Sidebar({ secciones }: { secciones: SeccionMenu[] }) {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col overflow-y-auto bg-sidebar text-sidebar-foreground lg:flex">
      <div className="px-6 pb-2 pt-6">
        <Logo claro />
      </div>
      <NavContenido secciones={secciones} />
    </aside>
  );
}
```

`src/components/layout/Topbar.tsx`:
```tsx
"use client";

import { useState } from "react";
import { LogOut, Menu } from "lucide-react";
import { Logo } from "@/components/marca/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ETIQUETA_ROL } from "@/lib/permisos";
import type { SeccionMenu } from "@/lib/menu";
import { NavContenido } from "./NavContenido";

export function Topbar({ nombre, rol, secciones }: { nombre: string; rol: string; secciones: SeccionMenu[] }) {
  const [abierto, setAbierto] = useState(false);
  const iniciales = nombre.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

  async function salir() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur lg:px-8">
      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menú">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 border-none bg-sidebar p-0 text-sidebar-foreground">
          <SheetHeader className="p-6 pb-0">
            <SheetTitle className="sr-only">Menú</SheetTitle>
            <Logo claro />
          </SheetHeader>
          <NavContenido secciones={secciones} onNavigate={() => setAbierto(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex-1" />
      <div className="hidden text-right leading-tight sm:block">
        <p className="text-sm font-semibold">{nombre}</p>
        <p className="text-xs text-muted-foreground">{ETIQUETA_ROL[rol] ?? rol}</p>
      </div>
      <div className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {iniciales}
      </div>
      <Button variant="outline" size="sm" onClick={salir}>
        <LogOut /> Salir
      </Button>
    </header>
  );
}
```

- [ ] **Step 3: Layout autenticado**

`src/app/(app)/layout.tsx`:
```tsx
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { menuPara } from "@/lib/menu";
import { getUsuarioActual } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  const secciones = menuPara(user.role.nombre);

  return (
    <div className="min-h-screen">
      <Sidebar secciones={secciones} />
      <div className="lg:pl-64">
        <Topbar nombre={user.nombre} rol={user.role.nombre} secciones={secciones} />
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Inicio, dashboard y "próximamente"**

Reemplazar `src/app/page.tsx`:
```tsx
import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { getUsuarioActual } from "@/lib/session";

export default async function Home() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  redirect(rutaInicio(user.role.nombre));
}
```

`src/app/(app)/dashboard/page.tsx`:
```tsx
import { redirect } from "next/navigation";
import { Boxes, ShoppingCart, Truck, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";

const PROXIMOS = [
  { Icon: ShoppingCart, titulo: "Ventas", texto: "Cobra rápido con escáner y ticket." },
  { Icon: Boxes, titulo: "Inventario", texto: "Stock siempre cuadrado con cada movimiento." },
  { Icon: Truck, titulo: "Compras", texto: "Entradas de mercancía y deudas a proveedores." },
  { Icon: Wallet, titulo: "Caja", texto: "Apertura, gastos y cierre que cuadra." },
];

export default async function DashboardPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "dashboard.ver")) redirect(rutaInicio(user.role.nombre));

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#7c3aed] p-8 text-white shadow-lg">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-accent/30 blur-2xl" />
        <h1 className="relative text-3xl font-bold">¡Hola, {user.nombre.split(" ")[0]}! 👋</h1>
        <p className="relative mt-2 max-w-xl text-white/85">
          Super MU ya está en marcha. Aquí verás tus ventas, ganancias y alertas en cuanto activemos cada módulo.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold">Lo que viene</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {PROXIMOS.map(({ Icon, titulo, texto }) => (
            <Card key={titulo} className="rounded-2xl">
              <CardContent className="flex flex-col gap-3 p-5">
                <div className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" />
                </div>
                <h3 className="font-bold">{titulo}</h3>
                <p className="text-sm text-muted-foreground">{texto}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
```

`src/app/(app)/[...modulo]/page.tsx`:
```tsx
import { notFound, redirect } from "next/navigation";
import { Hammer } from "lucide-react";
import { itemParaRuta, rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";

export default async function ProximamentePage({ params }: { params: Promise<{ modulo: string[] }> }) {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  const ruta = "/" + (await params).modulo.join("/");
  const item = itemParaRuta(ruta);
  if (!item) notFound();
  if (!tienePermiso(user.role.nombre, item.permiso)) redirect(rutaInicio(user.role.nombre));

  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 grid size-20 place-items-center rounded-3xl bg-accent text-accent-foreground shadow-md">
          <Hammer className="size-9" />
        </div>
        <h1 className="text-3xl font-bold">{item.label}</h1>
        <p className="mt-2 text-muted-foreground">Estamos construyendo esta sección. Muy pronto estará lista.</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Verificar tipos y build**

Run: `npm run typecheck && npm run build`
Expected: sin errores.

- [ ] **Step 6: Verificación manual por rol**

Run: `npm run dev`. Entrar como `admin@supermu.com` / `Admin12345`.
Expected: va a `/dashboard`; menú lateral violeta con las 7 secciones; ítem activo en amarillo; en móvil el botón ☰ abre el menú; "Salir" vuelve a `/login`. Abrir `/ventas/nueva` → pantalla "Próximamente". Abrir `/ruta-que-no-existe` → 404. (La verificación de Vendedor e Inventario se hace en Task 9 una vez se puedan crear usuarios.)

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: layout con menu lateral por rol, inicio por rol y paginas proximamente

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Pantalla de administración de usuarios

**Files:**
- Create: `src/app/(app)/admin/usuarios/page.tsx`, `src/app/(app)/admin/usuarios/UsuariosTabla.tsx`

**Interfaces:**
- Consumes: `listarUsuarios`, `listarRoles` (servicio directo, es server component), `getUsuarioActual`, `tienePermiso`, `ETIQUETA_ROL`, endpoints `POST /api/users`, `PATCH /api/users/:id`, shadcn `Dialog`, `Select`, `Table`, `Badge`, `Switch`, `Button`, `Input`, `Label`, `sonner`.
- Produces: `/admin/usuarios` (solo `admin.usuarios`); tipos `UsuarioFila`, `RolOpcion`.

- [ ] **Step 1: Página (servidor)**

`src/app/(app)/admin/usuarios/page.tsx`:
```tsx
import { redirect } from "next/navigation";
import { rutaInicio } from "@/lib/menu";
import { tienePermiso } from "@/lib/permisos";
import { getUsuarioActual } from "@/lib/session";
import { listarRoles, listarUsuarios } from "@/modules/usuarios/service";
import { UsuariosTabla } from "./UsuariosTabla";

export default async function UsuariosPage() {
  const user = await getUsuarioActual();
  if (!user) redirect("/login");
  if (!tienePermiso(user.role.nombre, "admin.usuarios")) redirect(rutaInicio(user.role.nombre));

  const [usuarios, roles] = await Promise.all([listarUsuarios(), listarRoles()]);
  return <UsuariosTabla usuarios={usuarios} roles={roles} />;
}
```

- [ ] **Step 2: Tabla y diálogo (cliente)**

`src/app/(app)/admin/usuarios/UsuariosTabla.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ETIQUETA_ROL } from "@/lib/permisos";

export type UsuarioFila = { id: number; nombre: string; email: string; activo: boolean; role: { id: number; nombre: string } };
export type RolOpcion = { id: number; nombre: string };

type Formulario = { nombre: string; email: string; password: string; roleId: string; activo: boolean };
const VACIO: Formulario = { nombre: "", email: "", password: "", roleId: "", activo: true };

export function UsuariosTabla({ usuarios, roles }: { usuarios: UsuarioFila[]; roles: RolOpcion[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<UsuarioFila | null>(null);
  const [form, setForm] = useState<Formulario>(VACIO);
  const [guardando, setGuardando] = useState(false);

  function nuevo() {
    setEditando(null);
    setForm(VACIO);
    setAbierto(true);
  }

  function editar(u: UsuarioFila) {
    setEditando(u);
    setForm({ nombre: u.nombre, email: u.email, password: "", roleId: String(u.role.id), activo: u.activo });
    setAbierto(true);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const roleId = Number(form.roleId);
      const res = editando
        ? await fetch(`/api/users/${editando.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              nombre: form.nombre,
              roleId,
              activo: form.activo,
              ...(form.password ? { password: form.password } : {}),
            }),
          })
        : await fetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nombre: form.nombre, email: form.email, password: form.password, roleId }),
          });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo guardar");
        return;
      }
      toast.success(editando ? "Usuario actualizado" : "Usuario creado");
      setAbierto(false);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Usuarios</h1>
          <p className="text-muted-foreground">Quién puede entrar a Super MU y con qué rol.</p>
        </div>
        <Button onClick={nuevo}>
          <Plus /> Nuevo usuario
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead className="hidden sm:table-cell">Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.nombre}</TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">{u.email}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{ETIQUETA_ROL[u.role.nombre] ?? u.role.nombre}</Badge>
                </TableCell>
                <TableCell>
                  <Badge className={u.activo ? "bg-mint/25 text-success hover:bg-mint/25" : "bg-coral/20 text-destructive hover:bg-coral/20"}>
                    {u.activo ? "Activo" : "Inactivo"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => editar(u)} aria-label={`Editar ${u.nombre}`}>
                    <Pencil />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="rounded-2xl">
          <form onSubmit={guardar} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editando ? "Editar usuario" : "Nuevo usuario"}</DialogTitle>
              <DialogDescription>
                {editando ? "Deja la contraseña vacía para no cambiarla." : "Asigna un rol y una contraseña inicial."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="u-nombre">Nombre</Label>
              <Input id="u-nombre" required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-email">Correo</Label>
              <Input id="u-email" type="email" required disabled={!!editando} value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-pass">{editando ? "Nueva contraseña (opcional)" : "Contraseña"}</Label>
              <Input id="u-pass" type="password" autoComplete="new-password" minLength={8} required={!editando}
                value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Rol</Label>
              <Select value={form.roleId} onValueChange={(v) => setForm({ ...form, roleId: v })}>
                <SelectTrigger><SelectValue placeholder="Elige un rol" /></SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>{ETIQUETA_ROL[r.nombre] ?? r.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {editando && (
              <div className="flex items-center justify-between rounded-xl border p-3">
                <Label htmlFor="u-activo">Usuario activo</Label>
                <Switch id="u-activo" checked={form.activo} onCheckedChange={(v) => setForm({ ...form, activo: v })} />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
              <Button type="submit" disabled={guardando || !form.roleId}>{guardando ? "Guardando…" : "Guardar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
```

- [ ] **Step 3: Verificar tipos y build**

Run: `npm run typecheck && npm run build`
Expected: sin errores.

- [ ] **Step 4: Verificación manual de roles (criterio de aceptación de la Fase 1)**

Run: `npm run dev`. Como admin, ir a **Administración → Usuarios** y crear:
- `vendedor@supermu.com` (Vendedor, clave `Vendedor123`)
- `inventario@supermu.com` (Inventario, clave `Inventario123`)

Cerrar sesión y entrar con cada uno. Expected:
- **Vendedor:** aterriza en `/ventas/nueva`; el menú solo muestra Ventas, Inventario (solo Productos) y Caja (Caja actual y Cierres); `/admin/usuarios`, `/dashboard` y `/reportes` lo devuelven a su inicio.
- **Inventario:** aterriza en `/inventario/productos`; el menú solo muestra Inventario y Compras; `/ventas/nueva` lo devuelve a su inicio.
- **Admin** intentando desactivarse siendo el único admin → toast de error "Debe quedar al menos un administrador activo".
- Un usuario desactivado ya no puede entrar y, si estaba con sesión abierta, vuelve a `/login` al recargar.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: administracion de usuarios (crear, editar rol, activar y resetear clave)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 10: README y verificación final de las fases 0 y 1

**Files:**
- Create: `README.md`

- [ ] **Step 1: README**

`README.md`:
````markdown
# Super MU

Sistema administrativo para la papelería Super MU: ventas, compras, inventario, caja y reportes.

## Puesta en marcha

```bash
npm install
cp .env.example .env        # y cambia SESSION_SECRET por un texto aleatorio largo
npm run db:push             # crea la base de datos (SQLite)
npm run db:seed             # roles, categorías y administrador inicial
npm run dev                 # http://localhost:3000
```

Administrador inicial: `admin@supermu.com` / `Admin12345` (cámbiala al entrar).

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas (Vitest, usa `prisma/test.db`) |
| `npm run typecheck` | Revisa tipos |
| `npm run db:reset` | Borra y recrea la BD de desarrollo con el seed |

## Documentación

- Diseño: `docs/superpowers/specs/2026-10-08-super-mu-design.md`
- Planes de implementación: `docs/superpowers/plans/`
````

- [ ] **Step 2: Verificación completa**

Run: `npm test && npm run typecheck && npm run build`
Expected: todas las pruebas pasan (seed, lib, auth, usuarios), sin errores de tipos y build exitoso.

- [ ] **Step 3: Verificar BD desde cero**

Run: `npm run db:reset`
Expected: BD recreada y "Administrador creado: admin@supermu.com". Iniciar sesión con él funciona.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "docs: README con puesta en marcha

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 5: Subir a GitHub (solo con permiso del usuario)**

Preguntar al usuario antes de ejecutar. Si confirma:
```bash
git branch -M main
git push -u origin main
```
Expected: el repositorio `CarlosRicoG/super-MU---Papeleria` muestra el código. Si el remoto ya tiene commits, no forzar: traer con `git pull --rebase origin main` y resolver.

---

## Autorevisión

**Cobertura de la spec (Fases 0 y 1):** proyecto/tema/logo/ícono (T1–T2) · 15 tablas e índices (T3) · seed admin + 3 roles + categorías (T3) · permisos en código y menú por rol (T4) · login con bcrypt, cookie httpOnly, límite de intentos, Zod (T5, T7) · usuarios/roles y auditoría (T6, T9) · layout con menú lateral y colapsable en móvil (T8) · "cada rol ve solo su menú" (T4 pruebas + T9 verificación manual). Las fases 2–8 quedan en planes futuros, como se indica al inicio.

**Consistencia de tipos:** `requireUser`, `conApi`, `leerJson`, `ApiError`, `normalizarEmail`, `registrarAuditoria`, `COOKIE_NAME`, `firmarToken/verificarToken`, `menuPara/rutaInicio/itemParaRuta`, `ETIQUETA_ROL`, `UsuarioFila/RolOpcion` usan los mismos nombres y firmas en todas las tareas. `token.ts` se crea en el Task 3 (Step 8) porque `tests/helpers.ts` lo necesita; su prueba llega en el Task 4.

**Sin marcadores pendientes:** todos los pasos de código muestran el contenido; los componentes `src/components/ui/*` los genera el CLI de shadcn (código de terceros) y se validan con `typecheck` y `build`.
