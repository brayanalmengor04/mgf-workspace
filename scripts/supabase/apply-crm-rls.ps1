# Aplica scripts/supabase/apply-crm-rls.sql en el proyecto remoto (requiere SUPABASE_DB_PASSWORD).
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$sqlPath = (Resolve-Path (Join-Path $PSScriptRoot 'apply-crm-rls.sql')).Path

# (sin dot-source; script autónomo)
$envFile = Join-Path $RepoRoot '.env.supabase'
Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
        Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
    }
}
$pass = $env:SUPABASE_DB_PASSWORD
if ([string]::IsNullOrWhiteSpace($pass)) { throw 'Falta SUPABASE_DB_PASSWORD en .env.supabase' }
$ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF.Trim() } else { 'nqhemnljkaggjrhhiyvq' }
$pgUser = "postgres.$ref"
$pgHost = 'aws-2-us-east-1.pooler.supabase.com'
$poolerFile = Join-Path $RepoRoot 'supabase\.temp\pooler-url'
if (Test-Path $poolerFile) {
    $poolerRaw = Get-Content $poolerFile -Raw
    if ($poolerRaw -match '@([^/:]+)') { $pgHost = $matches[1] }
}
$tmp = Join-Path $env:TEMP "supabase-pg-rls-$([guid]::NewGuid().ToString('N')).env"
"PGPASSWORD=$pass" | Set-Content -Path $tmp -NoNewline -Encoding ascii
Write-Host 'Aplicando permisos + RLS para QUOTIX...' -ForegroundColor Cyan
try {
    $out = docker run --rm --env-file $tmp -e PGSSLMODE=require -v "${sqlPath}:/sql/apply.sql:ro" postgres:16-alpine `
        psql -h $pgHost -p 5432 -U $pgUser -d postgres -v ON_ERROR_STOP=1 -f /sql/apply.sql 2>&1 | Out-String
    if ($out -match 'ERROR:\s') { throw $out }
    Write-Host ($out.Trim())
    Write-Host 'Listo: GRANT + políticas SELECT para authenticated.' -ForegroundColor Green
} finally {
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
}