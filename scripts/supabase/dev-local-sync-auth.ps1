# Crea usuarios en GoTrue LOCAL alineados con public.users (contraseña dev compartida).
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot

$raw = npx --yes supabase@latest status -o env 2>&1 | Out-String
$map = @{}
foreach ($line in ($raw -split "`n")) {
    if ($line -match '^\s*([A-Za-z_]+)=(.*)$') {
        $map[$matches[1].Trim()] = $matches[2].Trim().Trim('"')
    }
}
$base = $map['API_URL']
$service = $map['SERVICE_ROLE_KEY']
if (-not $base -or -not $service) {
    throw 'Supabase local no está listo (SERVICE_ROLE_KEY). Ejecuta just dev-db-start'
}

$devPass = if ($env:DEV_QUOTIX_PASSWORD) { $env:DEV_QUOTIX_PASSWORD } else { 'Quotix-Dev-2026!' }

$usersJson = npx --yes supabase@latest db query --read-only "select id, email, name, role, is_active from public.users order by id" 2>&1
$rows = @()
if ($usersJson -match '"rows"\s*:\s*\[') {
    if ($usersJson -match '(\{[\s\S]*"rows"[\s\S]*\})') {
        $parsed = $matches[1] | ConvertFrom-Json
        $rows = @($parsed.rows)
    }
}
if ($rows.Count -eq 0) {
    Write-Host 'No hay filas en public.users (¿corriste dev-db-pull?).' -ForegroundColor Yellow
    exit 0
}

$headers = @{
    apikey        = $service
    Authorization = "Bearer $service"
    'Content-Type' = 'application/json'
}
$list = Invoke-RestMethod -Uri "$base/auth/v1/admin/users?per_page=500" -Headers $headers -Method Get
$authByEmail = @{}
foreach ($u in $list.users) {
    if ($u.email) { $authByEmail[$u.email.ToLower()] = $u }
}

$ok = 0
foreach ($row in $rows) {
    if (-not $row.is_active) { continue }
    $email = [string]$row.email
    $meta = @{ role = [string]$row.role; legacy_user_id = [int]$row.id }
    $body = @{
        email         = $email
        password      = $devPass
        email_confirm = $true
        app_metadata  = $meta
        user_metadata = @{ full_name = [string]$row.name }
    }
    $existing = $authByEmail[$email.ToLower()]
    if ($existing) {
        $uid = $existing.id
        $upd = $body | ConvertTo-Json -Depth 5
        Invoke-RestMethod -Uri "$base/auth/v1/admin/users/$uid" -Headers $headers -Method Put -Body $upd | Out-Null
    } else {
        Invoke-RestMethod -Uri "$base/auth/v1/admin/users" -Headers $headers -Method Post -Body ($body | ConvertTo-Json -Depth 5) | Out-Null
    }
    $ok++
}

Write-Host "Auth local: $ok usuario(s) activos con contraseña de desarrollo." -ForegroundColor Green
Write-Host "  Password (solo local): $devPass" -ForegroundColor Cyan
Write-Host '  Login: http://localhost:4321/app/login — correo + contraseña (Google opcional solo si lo configuras en local)' -ForegroundColor Gray