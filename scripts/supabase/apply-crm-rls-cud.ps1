$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$sqlPath = (Resolve-Path (Join-Path $PSScriptRoot 'apply-crm-rls-cud.sql')).Path
$envFile = Join-Path $RepoRoot '.env.supabase'
Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
        Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
    }
}
$pass = $env:SUPABASE_DB_PASSWORD
$ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF.Trim() } else { 'nqhemnljkaggjrhhiyvq' }
$pgUser = "postgres.$ref"
$pgHost = 'aws-2-us-east-1.pooler.supabase.com'
$poolerFile = Join-Path $RepoRoot 'supabase\.temp\pooler-url'
if (Test-Path $poolerFile) {
    $poolerRaw = Get-Content $poolerFile -Raw
    if ($poolerRaw -match '@([^/:]+)') { $pgHost = $matches[1] }
}
$tmp = Join-Path $env:TEMP "supabase-pg-cud-$([guid]::NewGuid().ToString('N')).env"
"PGPASSWORD=$pass" | Set-Content -Path $tmp -NoNewline -Encoding ascii
Write-Host 'Políticas INSERT para CRM...' -ForegroundColor Cyan
try {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $out = docker run --rm --env-file $tmp -e PGSSLMODE=require -v "${sqlPath}:/sql/apply.sql:ro" postgres:16-alpine `
        psql -h $pgHost -p 5432 -U $pgUser -d postgres -v ON_ERROR_STOP=1 -f /sql/apply.sql 2>&1 | ForEach-Object { $_.ToString() } | Out-String
    $ErrorActionPreference = $prevEap
    if ($out -match 'ERROR:\s') { throw $out }
    Write-Host 'Listo: puedes crear presupuestos y cotizaciones.' -ForegroundColor Green
} finally {
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
}