# Un comando: Docker + Supabase local + datos de producción + Astro listo.
param(
    [switch]$SkipPull
)

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

if (-not $SkipPull) {
    & (Join-Path $here 'dev-local-start.ps1')
    & (Join-Path $here 'dev-local-pull.ps1')
} else {
    & (Join-Path $here 'dev-local-env.ps1')
}

Write-Host ''
Write-Host 'Tip: en otra terminal →  just astro-dev' -ForegroundColor Magenta