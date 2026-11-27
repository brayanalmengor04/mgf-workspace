# Dump MySQL prod desde el contenedor Railway (red interna). Requiere: railway ssh keys add
$ErrorActionPreference = 'Stop'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $RepoRoot

if (-not (Test-Path database/backups)) {
    New-Item -ItemType Directory -Path database/backups | Out-Null
}

$date = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$out = "database/backups/prod_$date.sql"

Write-Host "Volcando MySQL vía railway ssh (servicio mgf-workspace)..." -ForegroundColor Cyan

$dumpCmd = 'mysqldump --no-tablespaces -h "$MYSQLHOST" -P "${MYSQLPORT:-3306}" -u "$MYSQLUSER" -p"$MYSQLPASSWORD" "$MYSQLDATABASE"'
$outPath = Join-Path $RepoRoot $out
$errPath = "$outPath.err"
$railway = (Get-Command railway -ErrorAction Stop).Source

# cmd redirige stdout del dump sin re-codificar UTF-16 (Set-Content rompe SQL).
$inner = 'sh -c ' + [char]39 + $dumpCmd + [char]39
$cmd = "cmd /c `"`"$railway`" ssh -s mgf-workspace -- $inner > `"$outPath`" 2> `"$errPath`"`""
Invoke-Expression $cmd
if ($LASTEXITCODE -ne 0) {
    if (Test-Path $errPath) { Get-Content $errPath; Remove-Item $errPath -ErrorAction SilentlyContinue }
    throw "railway ssh falló (código $LASTEXITCODE)"
}
Remove-Item $errPath -ErrorAction SilentlyContinue

if ((Get-Item $out).Length -lt 1000) {
    throw "Backup demasiado pequeño. ¿SSH configurado? railway ssh keys add"
}

Write-Host "Respaldo guardado en $out" -ForegroundColor Green