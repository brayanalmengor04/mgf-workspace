# Crea (o actualiza) un usuario en Supabase Auth con el mismo email que public.users (rol admin).
# La contraseña la defines tú aquí — debe ser la que quieras usar en QUOTIX (puede ser la misma del Laravel si la recuerdas).
#
# Requiere SUPABASE_SERVICE_ROLE_KEY en .env.supabase (Dashboard → API → service_role, solo local).

param(
    [string]$Email = 'brayanalmengor300@gmail.com',
    [string]$Password
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
. (Join-Path $PSScriptRoot 'lib-pg-query.ps1')
$envFile = Join-Path $RepoRoot '.env.supabase'

if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
            Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
        }
    }
}

$ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF.Trim() } else { 'nqhemnljkaggjrhhiyvq' }
$serviceRole = $env:SUPABASE_SERVICE_ROLE_KEY
$base = "https://$ref.supabase.co"

if ([string]::IsNullOrWhiteSpace($serviceRole)) {
    Write-Host 'Falta SUPABASE_SERVICE_ROLE_KEY en .env.supabase' -ForegroundColor Yellow
    Write-Host 'Añade una línea (no la subas a git): https://supabase.com/dashboard/project/' + $ref + '/settings/api-keys'
    exit 1
}

function Test-SupabaseServiceRoleKey {
    param([string]$Key, [string]$ProjectRef)
    if ($Key.StartsWith('sb_secret_')) { return @{ ok = $false; reason = 'sb_secret' } }
    if ($Key -notmatch '^eyJ') { return @{ ok = $false; reason = 'not_jwt' } }
    try {
        $payload = ($Key.Split('.')[1]).Replace('-', '+').Replace('_', '/')
        while ($payload.Length % 4) { $payload += '=' }
        $json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json
        if ($json.role -ne 'service_role') {
            return @{ ok = $false; reason = "jwt_role_$($json.role)"; ref = $json.ref }
        }
        if ($json.ref -and $json.ref -ne $ProjectRef) {
            return @{ ok = $false; reason = 'wrong_project'; ref = $json.ref }
        }
        return @{ ok = $true }
    } catch {
        return @{ ok = $false; reason = 'jwt_decode' }
    }
}

$keyCheck = Test-SupabaseServiceRoleKey -Key $serviceRole -ProjectRef $ref
if (-not $keyCheck.ok) {
    Write-Host ''
    switch ($keyCheck.reason) {
        'sb_secret' {
            Write-Host 'SUPABASE_SERVICE_ROLE_KEY es sb_secret_ (no válida para este script).' -ForegroundColor Yellow
        }
        'jwt_role_anon' {
            Write-Host 'Pegaste la clave ANON en SUPABASE_SERVICE_ROLE_KEY (debe ser service_role).' -ForegroundColor Yellow
        }
        { $_ -like 'jwt_role_*' } {
            Write-Host "La JWT no es service_role (rol: $($keyCheck.reason -replace '^jwt_role_',''))." -ForegroundColor Yellow
        }
        'wrong_project' {
            Write-Host "La JWT es de otro proyecto (ref $($keyCheck.ref)), no de $ref." -ForegroundColor Yellow
        }
        default {
            Write-Host 'SUPABASE_SERVICE_ROLE_KEY no parece un JWT service_role válido.' -ForegroundColor Yellow
        }
    }
    Write-Host 'Dashboard → API Keys → Legacy API keys → service_role → Reveal (eyJ...)' -ForegroundColor Yellow
    Write-Host "https://supabase.com/dashboard/project/$ref/settings/api-keys" -ForegroundColor Gray
    exit 1
}

if (-not (Test-SupabaseServiceRoleLive -Key $serviceRole -BaseUrl $base)) {
    Write-Host 'SUPABASE_SERVICE_ROLE_KEY rechazada por Supabase (suele estar incompleta al copiar).' -ForegroundColor Yellow
    $fromCli = Get-SupabaseServiceRoleFromCli -ProjectRef $ref
    if ($fromCli -and (Test-SupabaseServiceRoleLive -Key $fromCli -BaseUrl $base)) {
        Write-Host 'Usando service_role del proyecto vinculado (CLI) y guardando en .env.supabase...' -ForegroundColor Green
        $serviceRole = $fromCli
        Update-EnvSupabaseServiceRole -EnvPath $envFile -Key $serviceRole
    } else {
        Write-Host 'Pega de nuevo la clave service_role completa (Legacy → Reveal, toda la línea eyJ...).' -ForegroundColor Yellow
        Write-Host "https://supabase.com/dashboard/project/$ref/settings/api-keys" -ForegroundColor Gray
        exit 1
    }
}

$apiHeaders = @{
    apikey        = $serviceRole
    Authorization = "Bearer $serviceRole"
}

function Get-LegacyUserFromPostgres {
    param([string]$UserEmail)
    $esc = $UserEmail.Replace("'", "''")
    $sql = "SELECT row_to_json(t) FROM (SELECT id, email, name, role, is_active FROM public.users WHERE email = '$esc' LIMIT 1) t"
    try {
        $json = Invoke-SupabasePgQuery -Sql $sql -RepoRoot $RepoRoot
        if ([string]::IsNullOrWhiteSpace($json)) { return $null }
        return $json | ConvertFrom-Json
    } catch {
        Write-Host "Postgres: $($_.Exception.Message)" -ForegroundColor DarkGray
        return $null
    }
}

function Get-LegacyUserFromDb {
    param([string]$UserEmail)
    $enc = [Uri]::EscapeDataString($UserEmail)
    $uri = "$base/rest/v1/users?email=eq.$enc&select=id,email,name,role,is_active&limit=1"
    try {
        $rows = Invoke-RestMethod -Uri $uri -Headers $apiHeaders -Method Get
        if ($rows -and @($rows).Count -ge 1) { return @($rows)[0] }
    } catch {
        Write-Host "REST users: $($_.Exception.Message)" -ForegroundColor DarkGray
    }
    return $null
}

function Get-LegacyUserFromCli {
    param([string]$UserEmail)
    $sql = "SELECT id, email, name, role, is_active FROM public.users WHERE email = '$($UserEmail.Replace("'","''"))' LIMIT 1;"
    Set-Location $RepoRoot
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $raw = & npx --yes supabase@latest db query --remote --read-only $sql 2>&1 | Out-String
    $ErrorActionPreference = $prev
    if ($raw -match '"rows"\s*:\s*\[') {
        if ($raw -match '(\{[\s\S]*"rows"[\s\S]*\})') {
            try {
                $parsed = $matches[1] | ConvertFrom-Json
                if ($parsed.rows -and $parsed.rows.Count -ge 1) { return $parsed.rows[0] }
            } catch { }
        }
    }
    if ($raw -match 'not linked|login|access token') {
        Write-Host 'CLI: proyecto no vinculado (se usó REST si pudo).' -ForegroundColor DarkGray
    }
    return $null
}

Write-Host 'Consultando public.users...' -ForegroundColor Cyan
$row = Get-LegacyUserFromPostgres -UserEmail $Email
if (-not $row) {
    $row = Get-LegacyUserFromDb -UserEmail $Email
}
if (-not $row) {
    Write-Host 'REST no devolvió fila; intentando supabase db query...' -ForegroundColor DarkGray
    $row = Get-LegacyUserFromCli -UserEmail $Email
}
if (-not $row) {
    throw @"
No pude leer public.users para $Email.
Revisa SUPABASE_DB_PASSWORD en .env.supabase (contraseña Database del proyecto).
"@
}

$role = $row.role.ToString()
$name = $row.name.ToString()
Write-Host "Legacy user id=$($row.id) role=$role name=$name" -ForegroundColor Gray

$plain = if ($Password) { $Password } else {
    Read-Host 'Contraseña para Supabase Auth (la usarás en /app/login; no se muestra ni se guarda en disco)'
}
if ([string]::IsNullOrWhiteSpace($plain) -or $plain.Length -lt 6) {
    throw 'Contraseña demasiado corta (mínimo 6, como Supabase).'
}

$headers = @{
    apikey          = $serviceRole
    Authorization   = "Bearer $serviceRole"
    'Content-Type'  = 'application/json'
    'User-Agent'    = 'Quotix-Auth-Bootstrap/1.0'
}

try {
    $list = Invoke-RestMethod -Uri "$base/auth/v1/admin/users?per_page=200" -Headers $headers -Method Get
} catch {
    $detail = $_.ErrorDetails.Message
    if ($detail -match 'Invalid API key') {
        Write-Host ''
        Write-Host 'Supabase rechazó SUPABASE_SERVICE_ROLE_KEY (Invalid API key).' -ForegroundColor Yellow
        Write-Host 'Vuelve a copiar service_role completo (Legacy API keys → Reveal, una sola línea eyJ...).' -ForegroundColor Yellow
        Write-Host 'No uses anon ni sb_secret_. Sin espacios al inicio/fin.' -ForegroundColor Yellow
        Write-Host "https://supabase.com/dashboard/project/$ref/settings/api-keys" -ForegroundColor Gray
        exit 1
    }
    throw
}
$existingUser = $list.users | Where-Object { $_.email -eq $Email } | Select-Object -First 1

$body = @{
    email             = $Email
    password          = $plain
    email_confirm     = $true
    user_metadata     = @{ full_name = $name }
    app_metadata      = @{ role = $role; legacy_user_id = [int]$row.id }
} | ConvertTo-Json -Depth 5

if ($existingUser) {
    $uid = $existingUser.id
    Write-Host "Actualizando usuario Auth $uid ..." -ForegroundColor Cyan
    $upd = @{
        password      = $plain
        email_confirm = $true
        app_metadata  = @{ role = $role; legacy_user_id = [int]$row.id }
        user_metadata = @{ full_name = $name }
    } | ConvertTo-Json -Depth 5
    Invoke-RestMethod -Uri "$base/auth/v1/admin/users/$uid" -Headers $headers -Method Put -Body $upd | Out-Null
} else {
    Write-Host 'Creando usuario en Supabase Auth...' -ForegroundColor Cyan
    Invoke-RestMethod -Uri "$base/auth/v1/admin/users" -Headers $headers -Method Post -Body $body | Out-Null
}

Write-Host ''
Write-Host "Listo. Entra en http://localhost:4321/app/login con:" -ForegroundColor Green
Write-Host "  Email:    $Email"
Write-Host '  Password: la que acabas de escribir'
Write-Host "  Rol:      $role (app_metadata)"