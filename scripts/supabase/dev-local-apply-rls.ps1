# Aplica GRANT + RLS en Postgres LOCAL (después de pull de datos).
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot
$cli = 'npx --yes supabase@latest'

foreach ($rel in @('apply-crm-rls.sql', 'apply-crm-rls-cud.sql', 'fix-sequences.sql')) {
    $path = (Resolve-Path (Join-Path $PSScriptRoot $rel)).Path
    Write-Host "Aplicando $rel en local..." -ForegroundColor Gray
    Invoke-Expression "$cli db query -f `"$path`""
    if ($LASTEXITCODE -ne 0) { throw "Falló $rel" }
}
Write-Host 'RLS + secuencias OK en local.' -ForegroundColor Green