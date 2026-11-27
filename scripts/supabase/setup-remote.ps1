# Vincula este repo a tu proyecto Supabase en la nube y prueba la conexión SQL.
# Uso: desde la raíz del repo →  .\scripts\supabase\setup-remote.ps1
#      o:  just supabase-setup

param(
    [string]$ProjectRef = $env:SUPABASE_PROJECT_REF
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")

if ([string]::IsNullOrWhiteSpace($ProjectRef)) {
    $ProjectRef = "nqhemnljkaggjrhhiyvq"
}

Set-Location $RepoRoot

$cli = "npx --yes supabase@latest"

Write-Host ""
Write-Host "=== MGF — Supabase CLI (opción 2) ===" -ForegroundColor Cyan
Write-Host "Project ref: $ProjectRef"
Write-Host ""

Write-Host "[1/4] Iniciar sesión en Supabase (se abrirá el navegador)..." -ForegroundColor Yellow
Invoke-Expression "$cli login"
if ($LASTEXITCODE -ne 0) { throw "supabase login falló." }

Write-Host ""
Write-Host "[2/4] Comprobar acceso a tus proyectos..." -ForegroundColor Yellow
Invoke-Expression "$cli projects list"
if ($LASTEXITCODE -ne 0) { throw "No se pudo listar proyectos. Revisa el login." }

Write-Host ""
Write-Host "[3/4] Vincular repo con el proyecto remoto..." -ForegroundColor Yellow
Write-Host "      Te pedirá la contraseña de la base de datos del proyecto (la de crear el proyecto)." -ForegroundColor Gray
Invoke-Expression "$cli link --project-ref $ProjectRef"
if ($LASTEXITCODE -ne 0) { throw "supabase link falló." }

Write-Host ""
Write-Host "[4/4] Consulta de prueba en la BD remota..." -ForegroundColor Yellow
Invoke-Expression "$cli db query --remote --read-only ""SELECT current_database() AS db, version() AS pg_version;"""
if ($LASTEXITCODE -ne 0) { throw "db query falló. ¿Contraseña de BD correcta al hacer link?" }

Write-Host ""
Write-Host "Listo. Proyecto vinculado y conexión OK." -ForegroundColor Green
Write-Host "Próximos pasos: just prod-backup  →  migrar MySQL → Postgres (pgloader)." -ForegroundColor Gray
Write-Host ""