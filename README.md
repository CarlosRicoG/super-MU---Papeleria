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

Si vas a servir el sitio por https, pon `COOKIE_SECURE="true"` en `.env`. Por http (red local) déjalo en `false`, o el navegador descarta la sesión.

Administrador inicial: `admin@supermu.com` / `Admin12345` (cámbiala al entrar).

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas (Vitest, usa `prisma/test.db`) |
| `npm run typecheck` | Revisa tipos |
| `npm run db:demo` | Llena la BD de desarrollo con datos de demostración a gran escala (2.000 productos, ~6.500 ventas, compras, caja y gastos). Reemplaza los datos de negocio, no toca usuarios |
| `npm run db:demo -- --productos 5000 --dias 365` | Lo mismo con otro volumen |
| `npm run db:reset` | Borra y recrea la BD de desarrollo con el seed |

## Documentación

- Diseño: `docs/superpowers/specs/2026-10-08-super-mu-design.md`
- Planes de implementación: `docs/superpowers/plans/`
