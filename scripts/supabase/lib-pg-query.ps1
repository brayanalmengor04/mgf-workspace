# Ejecuta SQL de solo lectura en Postgres remoto (pooler) vía Docker. Requiere SUPABASE_DB_PASSWORD.
function Invoke-SupabasePgQuery {
    param(
        [Parameter(Mandatory)]
        [string]$Sql,
        [string]$RepoRoot
    )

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
        throw 'Falta SUPABASE_DB_PASSWORD en .env.supabase (Database password, no es la del login).'
    }

    $ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF.Trim() } else { 'nqhemnljkaggjrhhiyvq' }
    $pgUser = "postgres.$ref"
    $pgHost = 'aws-2-us-east-1.pooler.supabase.com'
    $poolerFile = Join-Path $RepoRoot 'supabase\.temp\pooler-url'
    if (Test-Path $poolerFile) {
        $poolerRaw = Get-Content $poolerFile -Raw
        if ($poolerRaw -match '@([^/:]+)') { $pgHost = $matches[1] }
    }

    $tmp = Join-Path $env:TEMP "supabase-pg-q-$([guid]::NewGuid().ToString('N')).env"
  # ASCII only — contraseña va en env-file, no en la línea de comando
    "PGPASSWORD=$pass" | Set-Content -Path $tmp -NoNewline -Encoding ascii
    try {
        $out = docker run --rm --env-file $tmp -e PGSSLMODE=require postgres:16-alpine `
            psql -h $pgHost -p 5432 -U $pgUser -d postgres -t -A -c $Sql 2>&1 | Out-String
        if ($out -match 'FATAL|password authentication failed') {
            throw 'Contraseña de base de datos incorrecta (SUPABASE_DB_PASSWORD en .env.supabase).'
        }
        return $out.Trim()
    } finally {
        Remove-Item $tmp -Force -ErrorAction SilentlyContinue
    }
}

function Get-SupabaseServiceRoleFromCli {
    param([string]$ProjectRef)
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $raw = cmd /c "npx --yes supabase@latest projects api-keys --remote=$ProjectRef 2>nul"
    $ErrorActionPreference = $prev
    $jsonLine = ($raw -split "`r?`n" | Where-Object { $_.TrimStart().StartsWith('{') } | Select-Object -Last 1)
    if (-not $jsonLine) { return $null }
    $parsed = $jsonLine | ConvertFrom-Json
    $keys = if ($parsed.PSObject.Properties.Name -contains 'keys') { $parsed.keys } else { $parsed }
    $service = ($keys | Where-Object { $_.name -eq 'service_role' -or $_.id -eq 'service_role' } | Select-Object -First 1).api_key
    if (-not $service -or $service -match '····') { return $null }
    return $service.Trim()
}

function Test-SupabaseServiceRoleLive {
    param([string]$Key, [string]$BaseUrl)
    if ([string]::IsNullOrWhiteSpace($Key)) { return $false }
    $h = @{ apikey = $Key; Authorization = "Bearer $Key" }
    try {
        $null = Invoke-RestMethod -Uri "$BaseUrl/rest/v1/" -Headers $h -Method Get -TimeoutSec 15
        return $true
    } catch {
        $code = $_.Exception.Response.StatusCode.value__
        return ($code -ne 401 -and $code -ne 403)
    }
}

function Update-EnvSupabaseServiceRole {
    param([string]$EnvPath, [string]$Key)
    $lines = @()
    if (Test-Path $EnvPath) {
        $lines = Get-Content $EnvPath | Where-Object { $_ -notmatch '^\s*SUPABASE_SERVICE_ROLE_KEY\s*=' }
    }
    $lines += "SUPABASE_SERVICE_ROLE_KEY=$Key"
    $utf8 = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($EnvPath, ($lines -join "`n").TrimEnd() + "`n", $utf8)
}