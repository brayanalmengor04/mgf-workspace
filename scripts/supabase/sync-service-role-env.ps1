# Añade SUPABASE_SERVICE_ROLE_KEY a .env.supabase (no imprime la key).
# Requiere: npx supabase login + link del proyecto.

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$envPath = Join-Path $RepoRoot '.env.supabase'
$ref = 'nqhemnljkaggjrhhiyvq'
if (Test-Path (Join-Path $RepoRoot 'supabase\.temp\project-ref')) {
    $ref = (Get-Content (Join-Path $RepoRoot 'supabase\.temp\project-ref') -Raw).Trim()
}
. (Join-Path $PSScriptRoot 'lib-pg-query.ps1')
$baseUrl = "https://$ref.supabase.co"
if (Test-Path $envPath) {
    $existing = Get-Content $envPath -Raw
    if ($existing -match 'SUPABASE_SERVICE_ROLE_KEY\s*=\s*(\S+)') {
        $val = $matches[1].Trim()
        if ($val.Length -gt 20 -and $val -notmatch '^\s*#' -and (Test-SupabaseServiceRoleLive -Key $val -BaseUrl $baseUrl)) {
            Write-Host 'SUPABASE_SERVICE_ROLE_KEY ya válida en .env.supabase.' -ForegroundColor Green
            exit 0
        }
        if ($val.Length -gt 20) {
            Write-Host 'La key en .env.supabase no funciona (¿copiada incompleta?); refrescando desde CLI...' -ForegroundColor Yellow
        }
    }
}

$prev = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$raw = cmd /c "npx --yes supabase@latest projects api-keys --remote=$ref 2>nul"
$ErrorActionPreference = $prev
$jsonLine = ($raw -split "`r?`n" | Where-Object { $_.TrimStart().StartsWith('{') } | Select-Object -Last 1)
if (-not $jsonLine) {
    throw @"
No hay sesión CLI o el proyecto no está vinculado.
  npx supabase login
  npx supabase link --project-ref $ref
  just supabase-sync-service-role
"@
}

$parsed = $jsonLine | ConvertFrom-Json
$keys = if ($parsed.PSObject.Properties.Name -contains 'keys') { $parsed.keys } else { $parsed }

$service = ($keys | Where-Object { $_.name -eq 'service_role' -or $_.id -eq 'service_role' } | Select-Object -First 1).api_key
if (-not $service -or $service -match '····') {
    throw @"
No pude leer service_role completo desde el CLI.
Dashboard → botón Connect (arriba) o engranaje → API Keys → Legacy → service_role
https://supabase.com/dashboard/project/$ref/settings/api-keys
"@
}

$lines = @()
if (Test-Path $envPath) {
    $lines = Get-Content $envPath | Where-Object { $_ -notmatch '^\s*SUPABASE_SERVICE_ROLE_KEY\s*=' }
}
$lines += "SUPABASE_SERVICE_ROLE_KEY=$service"
if (-not ($lines -join "`n" -match 'SUPABASE_DB_PASSWORD')) {
    $lines = @('SUPABASE_DB_PASSWORD=', "SUPABASE_PROJECT_REF=$ref") + $lines
}
$utf8 = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($envPath, ($lines -join "`n").TrimEnd() + "`n", $utf8)

Write-Host "Listo: .env.supabase incluye SUPABASE_SERVICE_ROLE_KEY (no mostrada)." -ForegroundColor Green
Write-Host "Siguiente: just auth-bootstrap-admin" -ForegroundColor Gray