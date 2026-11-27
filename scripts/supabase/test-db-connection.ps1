# Prueba login a Postgres (pooler Supabase) sin mostrar la contraseña.
param([switch]$Quiet)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$envFile = Join-Path $RepoRoot '.env.supabase'
if (-not (Test-Path $envFile)) { throw 'Falta .env.supabase: copia .env.supabase.example y pon SUPABASE_DB_PASSWORD (Supabase Dashboard, Database).' }

Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
        Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
    }
}

$pass = $env:SUPABASE_DB_PASSWORD
if ([string]::IsNullOrWhiteSpace($pass)) { throw 'SUPABASE_DB_PASSWORD vacío.' }
if ($pass -notmatch '^[\x21-\x7E]+$') {
    throw @'
SUPABASE_DB_PASSWORD no parece la contraseña de la BD (debe ser ASCII, la que definiste al crear el proyecto).
No uses supabase-sync-env si falla: en Supabase Dashboard, Database, reset password y pegala en .env.supabase
'@
}

$ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF.Trim() } else { 'nqhemnljkaggjrhhiyvq' }
$pgUser = "postgres.$ref"
$pgHost = 'aws-2-us-east-1.pooler.supabase.com'
$poolerFile = Join-Path $RepoRoot 'supabase\.temp\pooler-url'
if ((Test-Path $poolerFile) -and ((Get-Content $poolerFile -Raw) -match '@([^/:]+)')) {
    $pgHost = $matches[1]
}

$tmp = Join-Path $env:TEMP "supabase-pg-test-$([guid]::NewGuid().ToString('N')).env"
"PGPASSWORD=$pass" | Set-Content -Path $tmp -NoNewline -Encoding ascii

try {
    docker run --rm --env-file $tmp -e PGSSLMODE=require postgres:16-alpine `
        psql -h $pgHost -p 5432 -U $pgUser -d postgres -t -A -c "select 1" 2>&1 | Out-String | ForEach-Object {
            if ($_ -match 'FATAL|error:') { throw "Conexión falló (revisa SUPABASE_DB_PASSWORD en .env.supabase). $_" }
        }
} finally {
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
}

if (-not $Quiet) {
    Write-Host "OK: pooler $pgHost (usuario $pgUser)." -ForegroundColor Green
}