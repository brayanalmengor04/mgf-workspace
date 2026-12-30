# Google OAuth + hooks CRM en el proyecto Supabase remoto (CLI).
# Requiere: supabase login, supabase link, .env.supabase con BD + credenciales Google.
#
# Uso: just supabase-google-auth
# Manual (solo una vez): Google Cloud OAuth client (ver docs/supabase-google-auth.md)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$envFile = Join-Path $RepoRoot '.env.supabase'

if (-not (Test-Path $envFile)) {
    throw 'Falta .env.supabase — copia .env.supabase.example y completa los valores.'
}

Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
        Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
    }
}

$pass = $env:SUPABASE_DB_PASSWORD
$googleId = $env:GOOGLE_OAUTH_CLIENT_ID
$googleSecret = $env:GOOGLE_OAUTH_CLIENT_SECRET
$ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF.Trim() } else { 'nqhemnljkaggjrhhiyvq' }

if ([string]::IsNullOrWhiteSpace($pass)) {
    throw 'Falta SUPABASE_DB_PASSWORD en .env.supabase (contraseña Database del proyecto).'
}
if ([string]::IsNullOrWhiteSpace($googleId) -or [string]::IsNullOrWhiteSpace($googleSecret)) {
    throw 'Faltan GOOGLE_OAUTH_CLIENT_ID y GOOGLE_OAUTH_CLIENT_SECRET en .env.supabase — créalos en Google Cloud primero.'
}

Set-Location $RepoRoot
$cli = 'npx --yes supabase@latest'

Write-Host '=== QUOTIX — Google Auth (Supabase CLI) ===' -ForegroundColor Cyan
Write-Host "Proyecto: $ref" -ForegroundColor Gray

Write-Host '[1/4] Secretos del proyecto (Google OAuth)...' -ForegroundColor Yellow
# La CLI rechaza nombres que empiezan con SUPABASE_
Invoke-Expression "$cli secrets set GOOGLE_OAUTH_CLIENT_ID=$googleId GOOGLE_OAUTH_CLIENT_SECRET=$googleSecret --yes"
if ($LASTEXITCODE -ne 0) { throw 'supabase secrets set falló.' }

$env:GOOGLE_OAUTH_CLIENT_ID = $googleId
$env:GOOGLE_OAUTH_CLIENT_SECRET = $googleSecret

Write-Host '[2/4] Migración: funciones + trigger (db push)...' -ForegroundColor Yellow
Invoke-Expression "$cli db push --remote --yes -p `"$pass`""
if ($LASTEXITCODE -ne 0) { throw 'supabase db push falló.' }

Write-Host '[3/4] Vista previa config Auth (diff)...' -ForegroundColor Yellow
Invoke-Expression "$cli config diff --remote"
if ($LASTEXITCODE -ne 0) { throw 'supabase config diff falló.' }

Write-Host '[4/4] Aplicar Auth (hooks + Google + URLs)...' -ForegroundColor Yellow
$env:SUPABASE_YES = 'true'
Invoke-Expression "$cli config push --remote --yes"
if ($LASTEXITCODE -ne 0) { throw 'supabase config push falló.' }
Remove-Item Env:\SUPABASE_YES -ErrorAction SilentlyContinue

Write-Host ''
Write-Host 'Listo en Supabase.' -ForegroundColor Green
Write-Host 'En Google Cloud → cliente OAuth Web, verifica:' -ForegroundColor Gray
Write-Host "  Authorized JavaScript origins: https://quotixpa.netlify.app , http://localhost:4321" -ForegroundColor Gray
Write-Host "  Authorized redirect URI: https://$ref.supabase.co/auth/v1/callback" -ForegroundColor Gray
Write-Host 'Falta el botón en el login Astro (signInWithOAuth) si aún no está en la app.' -ForegroundColor Gray
Write-Host ''