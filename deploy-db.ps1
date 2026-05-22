# deploy-db.ps1 — Aplica cambios del schema Prisma a Neon (Postgres en produccion)
# Uso: .\deploy-db.ps1

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "==> Generando Prisma Client..." -ForegroundColor Cyan
npx prisma generate

Write-Host ""
Write-Host "==> Aplicando schema a Neon (DATABASE_URL del .env)..." -ForegroundColor Cyan
Write-Host "    ATENCION: esto modifica la BD de produccion." -ForegroundColor Yellow
$confirm = Read-Host "Continuar? (s/n)"
if ($confirm -ne "s") {
    Write-Host "Cancelado." -ForegroundColor Yellow
    exit 0
}

npx prisma db push

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "Schema aplicado a Neon. Recuerda hacer 'git push' del schema.prisma si lo modificaste." -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "Fallo al aplicar el schema." -ForegroundColor Red
    exit 1
}
