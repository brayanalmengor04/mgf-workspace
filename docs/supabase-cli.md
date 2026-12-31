# Supabase CLI (proyecto remoto)

Conecta este repo a tu proyecto en Supabase sin depender del dashboard para probar la BD.

**Project ref (MGF):** `nqhemnljkaggjrhhiyvq` (`brayanalmengor04's Project`) — cámbialo con `SUPABASE_PROJECT_REF` si creas otro proyecto.

## Requisitos

- Node/npm (para `npx supabase`)
- Contraseña de **base de datos** del proyecto (la del formulario "Create project", no la anon key)

## Desarrollo local con datos de producción

Docker + copia de `public.*` a Postgres local: **[`docs/dev-local-database.md`](dev-local-database.md)** — comando `just dev-local`.

## Setup completo (recomendado)

```powershell
just supabase-setup
```

O:

```powershell
.\scripts\supabase\setup-remote.ps1
```

Otro proyecto:

```powershell
$env:SUPABASE_PROJECT_REF = "tu-ref-de-20-caracteres"
just supabase-setup
```

## Pasos manuales

```powershell
npx supabase@latest login
npx supabase@latest projects list
npx supabase@latest link --project-ref nqhemnljkaggjrhhiyvq
npx supabase@latest db query --remote --read-only "SELECT current_database(), version();"
```

## Comandos útiles (después de `link`)

```powershell
just supabase-status
just supabase-query "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';"
```

## Service role (solo scripts locales)

Para `just auth-bootstrap-admin` (crear admin en Supabase Auth):

**Opción A — automática (recomendada):**

```powershell
npx supabase login
just supabase-sync-service-role
just auth-bootstrap-admin
```

**Opción B — dashboard:**

1. Abre [API Keys](https://supabase.com/dashboard/project/nqhemnljkaggjrhhiyvq/settings/api)
2. Si ves **Publishable / Secret keys**: usa **Secret** (no la publishable).
3. Si ves **Legacy API Keys**: entra ahí → fila **`service_role`** → **Reveal** / copiar.
4. Pégala en `.env.supabase` como `SUPABASE_SERVICE_ROLE_KEY=...` (nunca al repo).

No confundir con la **Database password** (pestaña Database).

## Archivos

- `supabase/config.jsonc` — config local del CLI (creado con `supabase init`)
- `supabase/.temp/` — token/sesión (ignorado por git)

## Migrar datos MySQL → Supabase

1. Copia contraseña del proyecto en `.env.supabase`:

```powershell
copy .env.supabase.example .env.supabase
# SUPABASE_DB_PASSWORD = Dashboard → Database → Database password (la del proyecto, no anon/service key)
just supabase-db-ping
```

Si `supabase-sync-env` falla o la migración dice “password authentication failed”, pega la contraseña del dashboard en `.env.supabase` a mano (el almacén de Windows a veces no guarda el secret correcto).

2. **MySQL listo en local** (mientras armas la contraseña de Supabase):

```powershell
just supabase-prepare-mysql
```

3. Railway con sesión activa (datos **actuales** de prod):

```powershell
railway login
just prod-backup
just supabase-migrate
```

Si MySQL no tiene TCP público: Railway → MySQL → Networking → **Public TCP**, luego `just prod-backup`.

Alternativa SSH (`railway ssh keys add` + `just prod-backup-ssh`): a veces se cuelga en Windows; prioriza TCP público.

4. Si Railway falla, respaldo local (dato del backup, no en vivo):

```powershell
just supabase-migrate-local
```

5. Tipos para Astro:

```powershell
just supabase-gen-types
```

Archivo: `types/supabase-database.types.ts` — impórtalo en el proyecto Astro con `@supabase/supabase-js`.

5. Tras pgloader, si hace falta alinear secuencias: ejecuta `scripts/supabase/fix-sequences.sql` en SQL Editor de Supabase.

6. **Google Sign-In** (lista `public.users`): guía en [`docs/supabase-google-auth.md`](supabase-google-auth.md). Comando: `just supabase-google-auth` (migración + secretos + `config push`).

7. Si al crear presupuestos/cotizaciones aparece `permission denied for sequence …_id_seq`, el rol `authenticated` no tiene permiso en las secuencias (común tras pgloader). Arreglo: `just supabase-apply-crm-rls-cud` o en SQL Editor:

   ```sql
   GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
   ```