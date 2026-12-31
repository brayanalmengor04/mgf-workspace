# QUOTIX

Aplicación financiera (presupuestos, ahorros, cotizaciones) — **Astro + Supabase**.

## Desarrollo

**No necesitas Docker** para ver el diseño (el stack Laravel ya no está en esta rama).

```powershell
cd apps/web
copy .env.example .env
# Edita .env: PUBLIC_SUPABASE_ANON_KEY (Dashboard → API) y opcional PUBLIC_APP_BRAND=QUOTIX
npm run dev
```

O desde la raíz: `just astro-dev`

Abre en el navegador:

- **Landing:** http://localhost:4321/
- **Login:** http://localhost:4321/app/login
- **Panel:** http://localhost:4321/app/dashboard (requiere sesión Supabase)

## Supabase

Ver `docs/supabase-cli.md`, `docs/dev-local-database.md` (BD local en Docker) y `docs/spec-laravel-to-astro.md`.

```powershell
just supabase-db-ping
just supabase-gen-types
```

## Datos legacy

Backups MySQL: `database/backups/`. El código Laravel fue retirado en favor de `apps/web/`.