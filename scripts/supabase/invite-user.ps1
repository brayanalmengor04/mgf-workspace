# Alta usuario: public.users + Supabase Auth + correo Brevo (opcional)
param(
    [Parameter(Mandatory)][string]$Email,
    [Parameter(Mandatory)][string]$Name,
    [string]$Role = 'provider',
    [string]$Password,
    [switch]$NoMail
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
. (Join-Path $PSScriptRoot 'lib-pg-query.ps1')

foreach ($f in @((Join-Path $RepoRoot '.env'), (Join-Path $RepoRoot '.env.supabase'))) {
    if (-not (Test-Path $f)) { continue }
    Get-Content $f | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
            Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
        }
    }
}

$serviceRole = $env:SUPABASE_SERVICE_ROLE_KEY
$ref = if ($env:SUPABASE_PROJECT_REF) { $env:SUPABASE_PROJECT_REF.Trim() } else { 'nqhemnljkaggjrhhiyvq' }
$base = "https://$ref.supabase.co"

if ([string]::IsNullOrWhiteSpace($serviceRole)) {
    Write-Host 'Falta SUPABASE_SERVICE_ROLE_KEY — just supabase-sync-service-role' -ForegroundColor Yellow
    exit 1
}

$headers = @{
    apikey         = $serviceRole
    Authorization  = "Bearer $serviceRole"
    'Content-Type' = 'application/json'
}

$enc = [Uri]::EscapeDataString($Email)
$existing = Invoke-RestMethod -Uri "$base/rest/v1/users?email=eq.$enc&select=id,name,email,role,is_active&limit=1" -Headers $headers

if (-not $existing -or @($existing).Count -eq 0) {
    $insert = @{
        name      = $Name
        email     = $Email
        role      = $Role
        is_active = $true
        password  = '$2y$10$QUOTIX.SUPABASE.AUTH.ONLY.PLACEHOLDER.NOTFORLOGIN.XXXXXXXXXX'
    } | ConvertTo-Json
    $created = Invoke-RestMethod -Uri "$base/rest/v1/users" -Headers ($headers + @{ Prefer = 'return=representation' }) -Method Post -Body $insert
    $row = @($created)[0]
} else {
    $row = @($existing)[0]
    Write-Host "Usuario legacy ya existe id=$($row.id)" -ForegroundColor DarkGray
}

if ([string]::IsNullOrWhiteSpace($Password)) {
    $Password = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 14 | ForEach-Object { [char]$_ })
}

$bootstrap = Join-Path $PSScriptRoot 'bootstrap-auth-admin.ps1'
& $bootstrap -Email $Email -Password $Password

if (-not $NoMail) {
    $mailScript = Join-Path $RepoRoot 'scripts\mail\brevo-invite.ps1'
    if ((Test-Path $mailScript) -and $env:BREVO_API_KEY) {
        & $mailScript -To $Email -Name $Name -Password $Password
    } else {
        Write-Host 'Brevo no configurado — contraseña temporal:' -ForegroundColor Yellow
        Write-Host $Password -ForegroundColor Cyan
    }
}