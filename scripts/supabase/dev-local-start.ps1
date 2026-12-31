# Levanta Supabase local (Postgres + Auth + Studio) en Docker.
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot

try {
    docker info 2>&1 | Out-Null
} catch {
    throw @'
Docker Desktop no está activo.

1. Abre Docker Desktop y espera a que diga "Running".
2. Vuelve a ejecutar: just dev-db-start
'@
}

Write-Host 'Iniciando Supabase local (primera vez puede tardar varios minutos)...' -ForegroundColor Cyan
npx --yes supabase@latest start
if ($LASTEXITCODE -ne 0) { throw 'supabase start falló.' }

& (Join-Path $PSScriptRoot 'dev-local-env.ps1')
Write-Host ''
Write-Host 'Siguiente: just dev-db-pull  (copia datos CRM de producción)' -ForegroundColor Yellow
Write-Host 'Luego:    just astro-dev' -ForegroundColor Yellow