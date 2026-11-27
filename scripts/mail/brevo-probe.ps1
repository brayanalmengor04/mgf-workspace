# Prueba Brevo (mismas variables que Laravel: BREVO_API_KEY, MAIL_FROM_*)
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$envFiles = @(
    (Join-Path $RepoRoot '.env'),
    (Join-Path $RepoRoot '.env.supabase'),
    (Join-Path $RepoRoot 'apps\web\.env')
)
foreach ($f in $envFiles) {
    if (-not (Test-Path $f)) { continue }
    Get-Content $f | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $_ -notmatch '^\s*#') {
            Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
        }
    }
}

$key = $env:BREVO_API_KEY
$from = $env:MAIL_FROM_ADDRESS
$fromName = if ($env:MAIL_FROM_NAME) { $env:MAIL_FROM_NAME } else { 'QUOTIX' }
$to = if ($env:MAIL_PROBE_TO) { $env:MAIL_PROBE_TO } else { $from }

if ([string]::IsNullOrWhiteSpace($key)) {
    Write-Host 'Falta BREVO_API_KEY en .env' -ForegroundColor Yellow
    exit 1
}
if ([string]::IsNullOrWhiteSpace($from)) {
    Write-Host 'Falta MAIL_FROM_ADDRESS (remitente verificado en Brevo)' -ForegroundColor Yellow
    exit 1
}

$body = @{
    sender       = @{ email = $from; name = $fromName }
    to           = @(@{ email = $to })
    subject      = 'QUOTIX — prueba Brevo'
    htmlContent  = '<p>Correo de prueba desde <strong>QUOTIX</strong> (CLI).</p>'
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Uri 'https://api.brevo.com/v3/smtp/email' -Method Post -Headers @{
    accept      = 'application/json'
    'api-key'   = $key
    'content-type' = 'application/json'
} -Body $body | Out-Null

Write-Host "Correo enviado a $to" -ForegroundColor Green