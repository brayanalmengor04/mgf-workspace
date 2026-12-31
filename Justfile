# QUOTIX — Astro + Supabase
set shell := ["powershell.exe", "-ExecutionPolicy", "Bypass", "-c"]

default:
    @just astro-dev

# Frontend
astro-dev:
    cd apps/web && npm run dev

# Abre el navegador (el dev server debe estar corriendo: otra terminal con `just astro-dev`)
astro-open:
    Start-Process "http://localhost:4321/"
    Start-Process "http://localhost:4321/app/login"

astro-build:
    cd apps/web && npm run build

astro-preview:
    cd apps/web && npm run preview

astro-test-e2e:
    $env:PLAYWRIGHT_SKIP_WEBSERVER='1'; cd apps/web; npm run test:e2e

# Supabase
supabase-setup:
    .\scripts\supabase\setup-remote.ps1

supabase-db-ping:
    .\scripts\supabase\test-db-connection.ps1

supabase-sync-env:
    powershell -ExecutionPolicy Bypass -File .\scripts\supabase\sync-env-from-credentials.ps1

supabase-status:
    npx --yes supabase@latest projects list

supabase-query sql:
    npx --yes supabase@latest db query --remote --read-only "{{sql}}"

supabase-migrate:
    .\scripts\supabase\pgloader-migrate.ps1 -Source prod

supabase-migrate-local:
    .\scripts\supabase\pgloader-migrate.ps1 -Source local-backup

supabase-prepare-mysql:
    .\scripts\supabase\prepare-mysql-from-backup.ps1

# Supabase anon key → apps/web/.env (login Astro)
astro-sync-env:
    .\scripts\supabase\sync-astro-env.ps1

# service_role → .env.supabase (para auth-bootstrap-admin; requiere supabase login)
supabase-sync-service-role:
    .\scripts\supabase\sync-service-role-env.ps1

# Crea Auth para brayanalmengor300@gmail.com — usa SUPABASE_SERVICE_ROLE_KEY ya en .env.supabase
auth-bootstrap-admin:
    .\scripts\supabase\bootstrap-auth-admin.ps1

# Brevo (variables en .env: BREVO_API_KEY, MAIL_FROM_ADDRESS, MAIL_FROM_NAME)
mail-brevo-probe:
    .\scripts\mail\brevo-probe.ps1

invite-user email name role='provider':
    .\scripts\supabase\invite-user.ps1 -Email "{{email}}" -Name "{{name}}" -Role "{{role}}"

# GRANT + RLS para que el CRM Astro lea datos migrados (authenticated + legacy_user_id)
supabase-apply-crm-rls:
    .\scripts\supabase\apply-crm-rls.ps1

supabase-apply-crm-rls-cud:
    .\scripts\supabase\apply-crm-rls-cud.ps1

# Google OAuth + hooks (lista public.users). Requiere GOOGLE_OAUTH_* en .env.supabase
supabase-google-auth:
    .\scripts\supabase\apply-google-auth.ps1

# --- Desarrollo local (Docker): Supabase + copia de datos de producción ---
dev-local:
    .\scripts\supabase\dev-local.ps1

dev-db-start:
    .\scripts\supabase\dev-local-start.ps1

dev-db-pull:
    .\scripts\supabase\dev-local-pull.ps1

dev-db-env:
    .\scripts\supabase\dev-local-env.ps1

dev-db-stop:
    npx --yes supabase@latest stop

supabase-gen-types:
    if (-not (Test-Path types)) { New-Item -ItemType Directory -Path types | Out-Null }
    if (Test-Path .env.supabase) { Get-Content .env.supabase | ForEach-Object { if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') { Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"') } } }
    npx --yes supabase@latest gen types typescript --linked --schema public > types/supabase-database.types.ts
    Write-Host "types/supabase-database.types.ts"