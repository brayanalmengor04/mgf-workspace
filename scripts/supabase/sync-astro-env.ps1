# Escribe apps/web/.env con URL + anon key del proyecto Supabase vinculado (no imprime keys).
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$ref = 'nqhemnljkaggjrhhiyvq'
if (Test-Path (Join-Path $RepoRoot 'supabase\.temp\project-ref')) {
    $ref = (Get-Content (Join-Path $RepoRoot 'supabase\.temp\project-ref') -Raw).Trim()
}

$raw = & npx --yes supabase@latest projects api-keys --remote=$ref 2>$null
if (-not $raw) { throw "supabase projects api-keys falló. Ejecuta: npx supabase login" }
$jsonLine = ($raw -split "`n" | Where-Object { $_.TrimStart().StartsWith('{') } | Select-Object -Last 1)
if (-not $jsonLine) { throw 'No pude leer JSON de api-keys.' }

$payload = $jsonLine | ConvertFrom-Json
if ($payload.PSObject.Properties.Name -contains 'keys') {
    $keys = $payload.keys
} else {
    $keys = $payload
}
$anon = ($keys | Where-Object { $_.name -eq 'anon' -or $_.id -eq 'anon' } | Select-Object -First 1).api_key
if (-not $anon) {
    $anon = ($keys | Where-Object { $_.type -eq 'publishable' } | Select-Object -First 1).api_key
}
if (-not $anon) { throw 'No encontré anon/publishable key en la respuesta del CLI.' }

$brand = 'QUOTIX'
$envPath = Join-Path $RepoRoot 'apps\web\.env'

function Read-EnvMap([string]$path) {
    $map = @{}
    if (-not (Test-Path $path)) { return $map }
    Get-Content $path | ForEach-Object {
        $line = $_.Trim()
        if (-not $line -or $line.StartsWith('#')) { return }
        $eq = $line.IndexOf('=')
        if ($eq -lt 1) { return }
        $k = $line.Substring(0, $eq).Trim()
        $v = $line.Substring($eq + 1).Trim().Trim('"')
        $map[$k] = $v
    }
    return $map
}

$existing = Read-EnvMap $envPath
$rootEnv = Read-EnvMap (Join-Path $RepoRoot '.env')

$geminiKey = $existing['GEMINI_API_KEY']
if (-not $geminiKey) { $geminiKey = $rootEnv['GEMINI_API_KEY'] }
$geminiModel = $existing['GEMINI_MODEL']
if (-not $geminiModel) { $geminiModel = $rootEnv['GEMINI_MODEL'] }
$geminiVision = $existing['GEMINI_VISION_MODEL']
if (-not $geminiVision) { $geminiVision = $rootEnv['GEMINI_VISION_MODEL'] }
$siteUrl = $existing['PUBLIC_SITE_URL']
if (-not $siteUrl) { $siteUrl = 'http://localhost:4321' }

$lines = @(
    "PUBLIC_APP_BRAND=$brand",
    "PUBLIC_SITE_URL=$siteUrl",
    "PUBLIC_SUPABASE_URL=https://$ref.supabase.co",
    "PUBLIC_SUPABASE_ANON_KEY=$anon"
)
if ($geminiKey) { $lines += "GEMINI_API_KEY=$geminiKey" }
if ($geminiModel) { $lines += "GEMINI_MODEL=$geminiModel" }
if ($geminiVision) { $lines += "GEMINI_VISION_MODEL=$geminiVision" }

$utf8 = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($envPath, ($lines -join "`n") + "`n", $utf8)
if ($geminiKey) {
    Write-Host "GEMINI_API_KEY copiada desde .env existente o raíz." -ForegroundColor DarkGray
}
Write-Host "Listo: apps/web/.env (reinicia just astro-dev si estaba corriendo)." -ForegroundColor Green