# Migra esquema + datos MySQL → Supabase (pgloader).
#
# Modo prod (recomendado): railway login + backup fresco automático
#   just supabase-migrate
#
# Modo local (backup en database/backups): usa el .sql más reciente válido (>100KB)
#
# Requiere: .env.supabase con SUPABASE_DB_PASSWORD (misma contraseña del proyecto al hacer link)

param(
    [ValidateSet('prod', 'local-backup')]
    [string]$Source = 'prod',
    [switch]$SkipSupabasePing
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot

$envFile = Join-Path $RepoRoot '.env.supabase'
if (-not (Test-Path $envFile)) {
    if (-not [string]::IsNullOrWhiteSpace($env:SUPABASE_DB_PASSWORD)) {
        Write-Host 'Usando SUPABASE_DB_PASSWORD del entorno (sin .env.supabase).' -ForegroundColor Gray
    } else {
        Write-Host ''
        Write-Host 'Falta .env.supabase — copia .env.supabase.example y pon SUPABASE_DB_PASSWORD.' -ForegroundColor Yellow
        Write-Host 'O define:  $env:SUPABASE_DB_PASSWORD = "..."' -ForegroundColor Yellow
        throw 'Sin contraseña Supabase.'
    }
}

if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
            $name = $matches[1].Trim()
            $value = $matches[2].Trim().Trim('"')
            Set-Item -Path "env:$name" -Value $value
        }
    }
}

if ([string]::IsNullOrWhiteSpace($env:SUPABASE_DB_PASSWORD)) {
    throw 'SUPABASE_DB_PASSWORD está vacío en .env.supabase'
}
if ($env:SUPABASE_DB_PASSWORD -notmatch '^[\x21-\x7E]+$') {
    if ($SkipSupabasePing) {
        Write-Host 'AVISO: SUPABASE_DB_PASSWORD inválida; el volcado a Supabase fallará hasta que la corrijas.' -ForegroundColor Yellow
    } else {
        throw @'
SUPABASE_DB_PASSWORD inválida (no es la contraseña de Postgres).
Dashboard → Database → Database password → pégala en .env.supabase (o usa -SkipSupabasePing solo para preparar MySQL).
'@
    }
} elseif (-not $SkipSupabasePing) {
    & (Join-Path $PSScriptRoot 'test-db-connection.ps1') -Quiet
} else {
    Write-Host 'Omitiendo ping a Supabase (-SkipSupabasePing).' -ForegroundColor Gray
}

$ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF } else { 'nqhemnljkaggjrhhiyvq' }

$poolerFile = Join-Path $RepoRoot 'supabase\.temp\pooler-url'
$pgPoolerUrl = if (Test-Path $poolerFile) {
    (Get-Content $poolerFile -Raw).Trim()
} else {
    "postgresql://postgres.$ref@aws-0-us-east-1.pooler.supabase.com:5432/postgres"
}

# IPv6-only en db.*.supabase.co rompe pgloader en Docker (Windows); usamos pooler + PGPASSWORD.
if ($pgPoolerUrl -match '@([^/:]+)') {
    $pgHost = $matches[1]
} else {
    $pgHost = "aws-0-us-east-1.pooler.supabase.com"
}

$pgUser = "postgres.$ref"
$pgPassEsc = [uri]::EscapeDataString($env:SUPABASE_DB_PASSWORD)
$pgJdbc = "jdbc:postgresql://${pgHost}:5432/postgres?user=$([uri]::EscapeDataString($pgUser))&password=$pgPassEsc&sslmode=require"

$mysqlUrl = $null
$mysqlJdbc = $null

if ($Source -eq 'prod') {
    Write-Host 'Obteniendo credenciales MySQL de Railway (servicio MySQL)...' -ForegroundColor Cyan
  $v = railway variables --service MySQL --json 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0 -or $v -match 'Unauthorized') {
        throw 'Railway CLI sin sesión. Ejecuta: railway login  y vuelve a correr: just supabase-migrate'
    }
    $vars = $v | ConvertFrom-Json
    $user = $vars.MYSQLUSER.ToString().Trim()
    $pass = $vars.MYSQLPASSWORD.ToString().Trim()
    $db = $vars.MYSQLDATABASE.ToString().Trim()
    if ($vars.PSObject.Properties.Name -contains 'RAILWAY_TCP_PROXY_DOMAIN' -and $vars.RAILWAY_TCP_PROXY_DOMAIN) {
        $mysqlHost = $vars.RAILWAY_TCP_PROXY_DOMAIN.ToString().Trim()
        $mysqlPort = $vars.RAILWAY_TCP_PROXY_PORT.ToString().Trim()
    } elseif ($vars.MYSQLHOST -and "$($vars.MYSQLHOST)" -notmatch 'internal') {
        $mysqlHost = $vars.MYSQLHOST.ToString().Trim()
        $mysqlPort = $vars.MYSQLPORT.ToString().Trim()
    } else {
        throw 'MySQL sin TCP publico. Railway: servicio MySQL, Networking, Public TCP; luego vuelve a ejecutar pgloader-migrate.ps1 -Source prod.'
    }
    $mysqlUrl = "mysql://$([uri]::EscapeDataString($user)):$([uri]::EscapeDataString($pass))@$($mysqlHost):$($mysqlPort)/$($db)"
    $mysqlJdbc = "jdbc:mysql://${mysqlHost}:${mysqlPort}/${db}?user=$([uri]::EscapeDataString($user))&password=$([uri]::EscapeDataString($pass))&allowPublicKeyRetrieval=true&useSSL=false"
} else {
    Write-Host 'Modo local-backup: restaurando último backup válido en Docker MySQL...' -ForegroundColor Cyan
    $backup = Get-ChildItem database/backups/prod_*.sql | Where-Object { $_.Length -gt 100000 } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $backup) { throw 'No hay backup prod_*.sql válido (>100KB). Ejecuta railway login && just prod-backup' }

    docker compose up -d mysql | Out-Null
    Start-Sleep -Seconds 8
    cmd /c "docker compose exec -T mysql mysql -u laravel -psecret laravel -e `"DROP DATABASE IF EXISTS laravel; CREATE DATABASE laravel;`""
    cmd /c "docker compose exec -T mysql mysql -u laravel -psecret laravel < $($backup.FullName)"
    $mysqlUrl = 'mysql://laravel:secret@mysql:3306/laravel'
    $mysqlJdbc = 'jdbc:mysql://host.docker.internal:3309/laravel?user=laravel&password=secret&allowPublicKeyRetrieval=true&useSSL=false'
}

if ($env:SUPABASE_DB_PASSWORD -notmatch '^[\x21-\x7E]+$') {
    Write-Host ''
    Write-Host 'MySQL listo. Cuando tengas la contraseña: just supabase-db-ping && just supabase-migrate-local' -ForegroundColor Yellow
    exit 0
}

$loadTemplate = Get-Content (Join-Path $PSScriptRoot 'pgloader-mysql-to-supabase-v4.load') -Raw
$loadBody = $loadTemplate.Replace('PLACEHOLDER_MYSQL_JDBC', $mysqlJdbc).Replace('PLACEHOLDER_PG_JDBC', $pgJdbc)
$loadFile = Join-Path $env:TEMP "mgf-pgloader-$(Get-Date -Format 'yyyyMMddHHmmss').load"
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($loadFile, $loadBody, $utf8NoBom)

Write-Host ''
Write-Host '=== pgloader: MySQL → Supabase ===' -ForegroundColor Cyan
Write-Host "Target: $pgHost (pgloader v4 / JDBC)"
Write-Host ''

$jarPath = Join-Path $PSScriptRoot 'pgloader.jar'
if (-not (Test-Path $jarPath) -or (Get-Item $jarPath).Length -lt 1000000) {
    Write-Host 'Descargando pgloader v4 (JAR)...' -ForegroundColor Gray
    Invoke-WebRequest -Uri 'https://github.com/dimitri/pgloader/releases/download/v4-dev/pgloader.jar' -OutFile $jarPath -UseBasicParsing
}

docker pull eclipse-temurin:21-jre | Out-Null

$pgloaderArgs = @(
    'run', '--rm',
    '--add-host=host.docker.internal:host-gateway',
    '-v', "${loadFile}:/tmp/migrate.load:ro",
    '-v', "${jarPath}:/pgloader.jar:ro",
    'eclipse-temurin:21-jre',
    'java', '-jar', '/pgloader.jar', '/tmp/migrate.load'
)

& docker @pgloaderArgs

if ($LASTEXITCODE -ne 0) { throw 'pgloader falló.' }

Remove-Item $loadFile -ErrorAction SilentlyContinue

Write-Host ''
Write-Host 'Promoviendo schema railway -> public...' -ForegroundColor Cyan
$promoteSql = (Resolve-Path (Join-Path $PSScriptRoot 'promote-railway-to-public.sql')).Path
$tmpPromote = Join-Path $env:TEMP "supabase-pg-promote-$([guid]::NewGuid().ToString('N')).env"
"PGPASSWORD=$($env:SUPABASE_DB_PASSWORD)" | Set-Content -Path $tmpPromote -NoNewline -Encoding ascii
try {
    $promoteOut = docker run --rm --env-file $tmpPromote -e PGSSLMODE=require -v "${promoteSql}:/sql/promote.sql:ro" postgres:16-alpine `
        psql -h $pgHost -p 5432 -U $pgUser -d postgres -v ON_ERROR_STOP=1 -f /sql/promote.sql 2>&1 | Out-String
    if ($promoteOut -match 'ERROR:\s') { throw $promoteOut }
} finally {
    Remove-Item $tmpPromote -Force -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host 'Migración pgloader completada.' -ForegroundColor Green
Write-Host 'Verificando tablas en Supabase...' -ForegroundColor Cyan
npx --yes supabase@latest db query --remote --read-only @"
SELECT table_name
FROM information_schema.tables
WHERE table_schema IN ('public', 'laravel') AND table_type = 'BASE TABLE'
ORDER BY table_schema, table_name
LIMIT 30;
"@

Write-Host ''
Write-Host 'Opcional: just supabase-gen-types  (TypeScript para Astro)' -ForegroundColor Gray