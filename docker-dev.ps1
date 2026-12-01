# ============================================================
# EER RecyclePro - Docker utility script (Windows PowerShell)
# ============================================================
# Uso:
#   .\docker-dev.ps1 up            -> Avvia FE + BE + DB
#   .\docker-dev.ps1 down          -> Ferma tutto
#   .\docker-dev.ps1 logs          -> Log in tempo reale
#   .\docker-dev.ps1 status        -> Stato container
#   .\docker-dev.ps1 restart       -> Riavvia BE + FE
#   .\docker-dev.ps1 test          -> Tutti i test
#   .\docker-dev.ps1 test:smoke    -> Solo smoke test
#   .\docker-dev.ps1 test:api      -> Solo API test
#   .\docker-dev.ps1 test:e2e      -> Solo E2E test
#   .\docker-dev.ps1 test:regression
#   .\docker-dev.ps1 test:security
#   .\docker-dev.ps1 test:billing
#   .\docker-dev.ps1 db            -> Shell psql interattiva
#   .\docker-dev.ps1 clean         -> Reset completo (cancella volumi)
# ============================================================

param(
    [Parameter(Position=0)]
    [string]$Command = "help"
)

# Continue: docker scrive progress su stderr, Stop lo tratterebbe come errore fatale
$ErrorActionPreference = "Continue"

function Write-Info  { param($msg) Write-Host "[INFO] $msg" -ForegroundColor Cyan }
function Write-Ok    { param($msg) Write-Host "[ OK ] $msg" -ForegroundColor Green }
function Write-Warn  { param($msg) Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Write-Err   { param($msg) Write-Host "[ERR ] $msg" -ForegroundColor Red }

function Ensure-EnvFile {
    if (-not (Test-Path ".env")) {
        Write-Warn ".env non trovato - copio da .env.docker"
        Copy-Item ".env.docker" ".env"
        Write-Ok ".env creato. Personalizza le variabili se necessario."
    }
}

function Ensure-Stack {
    Ensure-EnvFile
    Write-Info "Avvio postgres e backend..."
    docker compose up -d --remove-orphans postgres backend
}

switch ($Command) {

    "up" {
        Ensure-EnvFile
        Write-Info "Avvio FE + BE + DB..."
        try { docker compose down --remove-orphans 2>$null } catch { }
        docker compose up --build -d --remove-orphans postgres backend frontend
        Write-Ok "Stack avviato!"
        Write-Host ""
        Write-Host "  Frontend : http://localhost:5173" -ForegroundColor Green
        Write-Host "  Backend  : http://localhost:3000/api" -ForegroundColor Green
        Write-Host "  Swagger  : http://localhost:3000/api/docs" -ForegroundColor Green
        Write-Host ""
        Write-Info "Log live : .\docker-dev.ps1 logs"
        Write-Info "Stop     : .\docker-dev.ps1 down"
    }

    "down" {
        Write-Info "Arresto container..."
        docker compose down
        Write-Ok "Container fermati."
    }

    "logs" {
        docker compose logs -f backend frontend
    }

    "status" {
        docker compose ps
    }

    "restart" {
        Write-Info "Riavvio BE + FE..."
        docker compose restart backend frontend
        Write-Ok "Riavviati."
    }

    "test" {
        Ensure-Stack
        Write-Info "Avvio test suite completa..."
        docker compose run --rm -e "NODE_ENV=test" tests bash run-tests.sh
    }

    "test:smoke" {
        Ensure-Stack
        docker compose run --rm tests npx tsx tests/smoke/index.test.ts
    }

    "test:api" {
        Ensure-Stack
        docker compose run --rm tests npx tsx tests/api/index.test.ts
    }

    "test:e2e" {
        Ensure-Stack
        docker compose run --rm tests npx tsx tests/e2e/index.test.ts
    }

    "test:regression" {
        Ensure-Stack
        docker compose run --rm tests npx tsx tests/regression/index.test.ts
    }

    "test:security" {
        Ensure-Stack
        docker compose run --rm tests npx tsx tests/security/index.test.ts
    }

    "test:billing" {
        Ensure-Stack
        docker compose run --rm tests npx tsx tests/billing/index.test.ts
    }

    "db" {
        Write-Info "Apertura shell psql..."
        docker compose exec postgres psql -U eer_user -d eer_recyclepro
    }

    "clean" {
        Write-Warn "Questo rimuovera' tutti i container e i volumi del progetto!"
        $confirm = Read-Host "Sei sicuro? (y/N)"
        if ($confirm -eq "y" -or $confirm -eq "Y") {
            docker compose down -v --rmi local
            Write-Ok "Pulizia completata."
        } else {
            Write-Info "Operazione annullata."
        }
    }

    default {
        Write-Host ""
        Write-Host "EER RecyclePro - Docker Dev Script" -ForegroundColor Magenta
        Write-Host "====================================" -ForegroundColor Magenta
        Write-Host ""
        Write-Host "  .\docker-dev.ps1 up            Avvia FE + BE + DB"
        Write-Host "  .\docker-dev.ps1 down          Ferma tutto"
        Write-Host "  .\docker-dev.ps1 logs          Log in tempo reale"
        Write-Host "  .\docker-dev.ps1 status        Stato dei container"
        Write-Host "  .\docker-dev.ps1 restart       Riavvia BE + FE"
        Write-Host ""
        Write-Host "  .\docker-dev.ps1 test          Tutti i test (via Docker)"
        Write-Host "  .\docker-dev.ps1 test:smoke"
        Write-Host "  .\docker-dev.ps1 test:api"
        Write-Host "  .\docker-dev.ps1 test:e2e"
        Write-Host "  .\docker-dev.ps1 test:regression"
        Write-Host "  .\docker-dev.ps1 test:security"
        Write-Host "  .\docker-dev.ps1 test:billing"
        Write-Host ""
        Write-Host "  .\docker-dev.ps1 db            Shell psql interattiva"
        Write-Host "  .\docker-dev.ps1 clean         Reset completo (ATTENZIONE: cancella volumi)"
        Write-Host ""
        Write-Host "URL esposti:" -ForegroundColor Yellow
        Write-Host "  Frontend : http://localhost:5173"
        Write-Host "  Backend  : http://localhost:3000/api"
        Write-Host "  Swagger  : http://localhost:3000/api/docs"
        Write-Host ""
    }
}
