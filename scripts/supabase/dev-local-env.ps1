# Escribe apps/web/.env.local apuntando al Supabase local (Docker).
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot

function Test-DockerRunning {
    try {
        docker info 2>&1 | Out-Null
        return $true
    } catch {
        return $false
    }
}

if (-not (Test-DockerRunning)) {
    throw 'Docker no está corriendo. Abre Docker Desktop y vuelve a ejecutar: just dev-db-start'
}

$raw = npx --yes supabase@latest status -o env 2>&1 | Out-String
if ($raw -match 'not running|stopped') {
    throw 'Supabase local no está arriba. Ejecuta: just dev-db-start'
}

$map = @{}
foreach ($line in ($raw -split "`n")) {
    if ($line -match '^\s*([A-Za-z_]+)=(.*)$') {
        $map[$matches[1].Trim()] = $matches[2].Trim().Trim('"')
    }
}

$api = $map['API_URL']
$anon = $map['ANON_KEY']
if (-not $api -or -not $anon) {
    throw 'No pude leer API_URL / ANON_KEY de `supabase status`. ¿Stack local levantado?'
}

$envPath = Join-Path $RepoRoot 'apps\web\.env.local'
$lines = @(
    '# Generado por just dev-db-env — Supabase LOCAL (no producción)',
    "PUBLIC_SUPABASE_URL=$api",
    "PUBLIC_SUPABASE_ANON_KEY=$anon",
    'PUBLIC_SITE_URL=http://localhost:4321',
    'PUBLIC_APP_BRAND=QUOTIX',
    ''
)
$utf8 = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($envPath, ($lines -join "`n"), $utf8)

Write-Host "Listo: $envPath" -ForegroundColor Green
Write-Host "Studio local: $($map['STUDIO_URL'])" -ForegroundColor Cyan
Write-Host "Mailpit (correos): $($map['MAILPIT_URL'])" -ForegroundColor Gray