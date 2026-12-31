# Snapshot de public.* en Supabase PRODUCCIÓN → Postgres local (Docker).
param(
    [switch]$SkipDump
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot
$cli = 'npx --yes supabase@latest'

$envFile = Join-Path $RepoRoot '.env.supabase'
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
            Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
        }
    }
}
$pass = $env:SUPABASE_DB_PASSWORD
if ([string]::IsNullOrWhiteSpace($pass)) {
    throw 'Falta SUPABASE_DB_PASSWORD en .env.supabase (contraseña Database del proyecto remoto).'
}

try { docker info 2>&1 | Out-Null } catch { throw 'Docker no está corriendo. just dev-db-start primero.' }

$snapDir = Join-Path $RepoRoot 'supabase\snapshots'
if (-not (Test-Path $snapDir)) { New-Item -ItemType Directory -Path $snapDir | Out-Null }
$stamp = Get-Date -Format 'yyyyMMdd-HHmm'
$snapFile = Join-Path $snapDir "public-data-$stamp.sql"

$exclude = @(
    'public.migrations',
    'public.cache',
    'public.cache_locks',
    'public.failed_jobs',
    'public.job_batches',
    'public.jobs',
    'public.sessions',
    'public.password_reset_tokens'
) -join ','

if (-not $SkipDump) {
    Write-Host '[1/6] Volcando datos public.* desde producción...' -ForegroundColor Cyan
    $dumpArgs = @(
        'db', 'dump', '--remote',
        '--data-only', '--use-copy',
        '-s', 'public',
        '-x', $exclude,
        '-f', $snapFile,
        '-p', $pass
    )
    & npx --yes supabase@latest @dumpArgs
    if ($LASTEXITCODE -ne 0) { throw 'supabase db dump --remote falló.' }
    Write-Host "  Guardado: $snapFile" -ForegroundColor Gray
} else {
    $latest = Get-ChildItem $snapDir -Filter 'public-data-*.sql' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $latest) { throw 'No hay snapshot; quita -SkipDump.' }
    $snapFile = $latest.FullName
    Write-Host "Usando snapshot existente: $snapFile" -ForegroundColor Yellow
}

Write-Host '[2/6] Reseteando BD local (migraciones)...' -ForegroundColor Cyan
$env:SUPABASE_YES = 'true'
Invoke-Expression "$cli db reset --no-seed --yes"
Remove-Item Env:\SUPABASE_YES -ErrorAction SilentlyContinue
if ($LASTEXITCODE -ne 0) { throw 'supabase db reset falló.' }

Write-Host '[3/6] Importando datos...' -ForegroundColor Cyan
Invoke-Expression "$cli db query -f `"$snapFile`""
if ($LASTEXITCODE -ne 0) { throw 'Import del snapshot falló.' }

Write-Host '[4/6] RLS + secuencias...' -ForegroundColor Cyan
& (Join-Path $PSScriptRoot 'dev-local-apply-rls.ps1')

Write-Host '[5/6] Usuarios Auth locales...' -ForegroundColor Cyan
& (Join-Path $PSScriptRoot 'dev-local-sync-auth.ps1')

Write-Host '[6/6] .env.local para Astro...' -ForegroundColor Cyan
& (Join-Path $PSScriptRoot 'dev-local-env.ps1')

Write-Host ''
Write-Host '=== Copia local lista ===' -ForegroundColor Green
Write-Host '  just astro-dev   → http://localhost:4321/app/login'
Write-Host '  Studio: supabase status (DB visual)'