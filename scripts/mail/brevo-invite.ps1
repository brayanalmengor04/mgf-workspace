param(
    [Parameter(Mandatory)][string]$To,
    [Parameter(Mandatory)][string]$Name,
    [Parameter(Mandatory)][string]$Password,
    [string]$LoginUrl = 'https://quotixpa.netlify.app/app/login',
    [string]$Brand = 'QUOTIX'
)

$ErrorActionPreference = 'Stop'
$key = $env:BREVO_API_KEY
$from = $env:MAIL_FROM_ADDRESS
$fromName = if ($env:MAIL_FROM_NAME) { $env:MAIL_FROM_NAME } else { $Brand }

if ([string]::IsNullOrWhiteSpace($key) -or [string]::IsNullOrWhiteSpace($from)) {
    throw 'BREVO_API_KEY / MAIL_FROM_ADDRESS no configurados'
}

$html = @"
<p>Hola $Name,</p>
<p>Acceso a <strong>$Brand</strong>:</p>
<ul><li><b>Correo:</b> $To</li><li><b>Contraseña temporal:</b> $Password</li></ul>
<p><a href="$LoginUrl">Iniciar sesión</a></p>
"@

$body = @{
    sender      = @{ email = $from; name = $fromName }
    to          = @(@{ email = $To })
    subject     = "Acceso a $Brand"
    htmlContent = $html
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Uri 'https://api.brevo.com/v3/smtp/email' -Method Post -Headers @{
    accept = 'application/json'
    'api-key' = $key
    'content-type' = 'application/json'
} -Body $body | Out-Null

Write-Host "Invitación enviada a $To" -ForegroundColor Green