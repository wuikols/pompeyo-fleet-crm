# deploy.ps1 — Sube cambios a GitHub (Vercel redesplegará solo)
# Uso: .\deploy.ps1 "descripcion del cambio"

param(
    [Parameter(Mandatory=$true, Position=0)]
    [string]$Message
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "==> Estado actual del repo..." -ForegroundColor Cyan
git status --short

Write-Host ""
Write-Host "==> Preparando cambios..." -ForegroundColor Cyan
git add .

Write-Host ""
Write-Host "==> Creando commit..." -ForegroundColor Cyan
git commit -m $Message

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "No hay cambios para subir." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "==> Subiendo a GitHub..." -ForegroundColor Cyan
git push

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "Listo. Vercel detectara el push y redesplegara en 1-2 min." -ForegroundColor Green
    Write-Host "Revisa el progreso en: https://vercel.com/dashboard" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "El push fallo. Revisa el error arriba." -ForegroundColor Red
    exit 1
}
