# Restaura el último prod_*.sql válido en Docker MySQL (sin tocar Supabase).
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot

$backup = Get-ChildItem database/backups/prod_*.sql | Where-Object { $_.Length -gt 100000 } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $backup) { throw 'No hay backup prod_*.sql válido (>100KB).' }

Write-Host "Backup: $($backup.Name) ($([math]::Round($backup.Length / 1KB)) KB)" -ForegroundColor Cyan
docker compose up -d mysql | Out-Null
Start-Sleep -Seconds 8
cmd /c "docker compose exec -T mysql mysql -u laravel -psecret laravel -e `"DROP DATABASE IF EXISTS laravel; CREATE DATABASE laravel;`""
cmd /c "docker compose exec -T mysql mysql -u laravel -psecret laravel < $($backup.FullName)"

$raw = docker compose exec -T mysql mysql -u laravel -psecret laravel -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='laravel';" 2>&1 | Out-String
$tables = if ($raw -match '(?m)^(\d+)\s*$') { $matches[1] } else { '—' }
Write-Host "MySQL local listo. Tablas en laravel: $tables" -ForegroundColor Green
Write-Host "Siguiente: pon SUPABASE_DB_PASSWORD en .env.supabase → just supabase-db-ping → just supabase-migrate-local" -ForegroundColor Gray