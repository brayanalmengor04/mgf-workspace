# Base de datos local (Docker + datos de producción)

Quotix en desarrollo puede usar **Supabase local** en contenedores Docker, con los mismos datos CRM que **producción** (Postgres en la nube), sin tocar Netlify ni la BD remota al leer.

## Un solo comando (recomendado)

Requisitos: **Docker Desktop** encendido, `.env.supabase` con `SUPABASE_DB_PASSWORD`, proyecto ya vinculado (`just supabase-setup`).

```powershell
just dev-local
```

Eso hace:

1. `supabase start` — Postgres, Auth, Studio, Mailpit en Docker  
2. `supabase db dump --remote` — solo datos de `public.*` (sin tablas Laravel cache/jobs)  
3. `supabase db reset` local + import del snapshot  
4. RLS + secuencias (`apply-crm-rls*.sql`, `fix-sequences.sql`)  
5. Usuarios **Auth locales** con la misma lista que `public.users`  
6. `apps/web/.env.local` → apunta Astro al Supabase **local** (127.0.0.1)

Luego:

```powershell
just astro-dev
```

Login: **http://localhost:4321/app/login** con el correo de un usuario activo y la contraseña de desarrollo (la imprime el script al final; por defecto `Quotix-Dev-2026!`, o define `DEV_QUOTIX_PASSWORD`).

- **Studio (explorar tablas):** URL que muestra `supabase status` (típico `http://127.0.0.1:54323`)  
- **Mailpit (emails de prueba):** en `supabase status`

## Comandos por pasos

| Comando | Qué hace |
|---------|-----------|
| `just dev-db-start` | Solo levanta Docker + `.env.local` |
| `just dev-db-pull` | Vuelve a traer datos de prod a la BD local |
| `just dev-db-env` | Regenera `.env.local` tras reiniciar stack |
| `just dev-db-stop` | Para contenedores Supabase local |

Snapshot guardado en `supabase/snapshots/` (gitignored). Para reimportar sin volver a descargar:

```powershell
.\scripts\supabase\dev-local-pull.ps1 -SkipDump
```

## Qué **no** es este flujo

| Antiguo (Laravel / MySQL) | Actual (Astro / Supabase) |
|---------------------------|---------------------------|
| `just prod-backup` → backup MySQL Railway | **No** alimenta Astro directamente |
| `just supabase-migrate` → pgloader MySQL→Supabase nube | Migración histórica a la nube |
| `just fresh-seed` | Seeders Laravel (legacy) |

Para **desarrollo Astro hoy**, usa **`just dev-local`** o **`just dev-db-pull`**.

## Seguridad

- Los snapshots locales pueden contener datos reales; no los subas a git (`supabase/snapshots/` está ignorado).  
- `.env.local` apunta a localhost; producción sigue usando `apps/web/.env` / Netlify.  
- Google OAuth en local es opcional; lo habitual es **correo + contraseña dev**.

## Solución de problemas

| Síntoma | Arreglo |
|---------|---------|
| `Docker no está corriendo` | Abre Docker Desktop |
| `SUPABASE_DB_PASSWORD` | Dashboard → Database password en `.env.supabase` |
| Login falla tras pull | `just dev-db-pull` de nuevo (recrea Auth local) |
| Permisos en presupuestos | `.\scripts\supabase\dev-local-apply-rls.ps1` |