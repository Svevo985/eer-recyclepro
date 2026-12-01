# EER RecyclePro — AI Agent Context

## WHAT / WHY
**EER RecyclePro** = SaaS B2B italiano per la gestione dei **Codici EER** (Elenco Europeo Rifiuti).
Permette a aziende di smaltimento di cercare codici EER, mappare le proprie competenze, gestire clienti premium via Stripe.
Stack: `React 19 + Vite + Tailwind 4 | Express 5 + Node 20 | PostgreSQL 16 | Stripe | Resend`

## WHERE — Struttura root
```
src/          → Frontend React (pages/, components/, context/, api/)
server/       → Backend Express
  index.ts    → Entry: CORS, Helmet, rate-limit, session, routes mount
  routes.ts   → Tutti gli endpoint API
  db/index.ts → Pool PostgreSQL (unico DB, no SQLite)
  data-access/→ users.ts | eer.ts | billing.ts | analytics.ts
  auth/       → google.ts (OAuth) | mfa.ts (TOTP)
  sessions/   → middleware.ts | manager.ts (DB-backed)
  stripe/     → checkout.ts | webhook.ts
  asha.ts     → Bug remediation workflow (Analysis→Staging→Hardening→Approval)
  email.ts    → Resend API
  monitoring.ts → Sliding window RPM/latency alerts
  seed.ts     → Popola DB in DEV
tests/        → smoke/ | api/ | e2e/ | regression/ | security/ | billing/ | load/ | k6/ | zap/
docker/       → Dockerfile.backend | Dockerfile.frontend
nginx/conf.d/ → dev.conf | prod.conf | static.conf
docs/         → MAP.md (schema+methods) | FLOWS.md (flow verticali)
scripts/      → build-all.ts | predeploy-check.sh
docker-compose.yml     → Setup locale completo (FE+BE+DB+tests)
docker-dev.ps1         → Script PowerShell helper
vite.config.docker.ts  → Config Vite per Docker (proxy → backend:3000)
```

## DATABASE — Schema (16 tabelle, PostgreSQL only)
```
users(id,email UK,password_hash,auth_provider,status,login_attempts,locked_until)
eer_codes(id,codice UK,descrizione,pericoloso,categoria,costi_medio_smaltimento)
companies(id,nome_azienda,p_iva,indirizzo,rating)
eer_company_map(id,eer_id FK,company_id FK)
recent_searches(id,user_id FK,query,created_at)
purchases(id,user_id FK,eer_code_id FK,status)
sessions(id,sid UK,data JSON,expire_at,ip_address)
billing_customers(id,user_id FK,stripe_customer_id UK)
subscriptions(id,user_id FK,stripe_subscription_id UK,status,current_period_end)
invoices(id,user_id FK,stripe_invoice_id UK,amount_paid,status)
stripe_events(id,stripe_event_id UK,type,status)  ← dedup Stripe
mfa_secrets(id,user_id FK,secret,backup_codes,enabled)
audit_log(id,user_id FK,action,ip_address)
admin_audit_logs(id,admin_id FK,action,target_table,changes)
roles(id,name) | user_roles(user_id FK,role_id FK)
```

## PATTERNS DA SEGUIRE
- **DB access**: sempre `await getDbAsync()` nei data-access, mai `getDb()` sincrono
- **Auth**: session cookie HttpOnly+Secure, IP binding, rotazione su ogni request, max-age 15m
- **Error handling**: process.on uncaughtException + unhandledRejection già in index.ts
- **Rate limiting**: middleware/rate-limit.ts con express-rate-limit (globale + per-route)
- **Transactions**: `db.transaction(async (client) => { ... })` per operazioni multi-step

---

## 🐳 DOCKER — Avvio locale

> **⚠️ TAILSCALE FIX attivo**: subnet `172.28.0.0/16` + PG bindato su `127.0.0.1:5432`

```powershell
# 1. Prima volta — crea .env dai default Docker
Copy-Item .env.docker .env

# 2. Avvia FE + BE + DB
docker compose up --build

# Comandi rapidi via script
.\docker-dev.ps1 up       # avvia tutto
.\docker-dev.ps1 down     # ferma tutto
.\docker-dev.ps1 logs     # log live
.\docker-dev.ps1 db       # shell psql interattiva
.\docker-dev.ps1 clean    # reset completo (CANCELLA volumi)
```

**URL esposti:**
| Servizio | URL |
|----------|-----|
| Frontend (Vite HMR) | `http://localhost:5173` |
| Backend API | `http://localhost:3000/api` |
| Swagger / Docs | `http://localhost:3000/api/docs` |
| PostgreSQL | `127.0.0.1:5432` |

**Architettura container:**
```
172.28.0.10 eer-postgres  (PostgreSQL 16)
172.28.0.20 eer-backend   (Express + tsx, port 127.0.0.1:3000)
172.28.0.30 eer-frontend  (Vite HMR, port 0.0.0.0:5173)
172.28.0.40 eer-tests     (runner — profile: test, run once and exit)
```

---

## 🚀 AVVIO LOCALE (senza Docker)

> Richiede: PostgreSQL in esecuzione (su WSL oppure nativo)

```powershell
# PostgreSQL su WSL (se non usi Docker)
wsl -d Ubuntu -u root pg_ctlcluster 18 main start
# verifica: wsl -d Ubuntu -u root pg_lsclusters

# Seed DB (solo se vuoto)
npx tsx server/seed.ts

# Backend
npx tsx server/index.ts

# Frontend (in altro terminale)
npm run dev
```

**Config .env minima per locale:**
```
DB_HOST=127.0.0.1    # IPv4 esplicito! non 'localhost' (evita IPv6 su Node)
DB_PORT=5432
DB_NAME=eer_recyclepro
DB_USER=eer_user
DB_PASSWORD=pippo
DB_SSL=false
JWT_SECRET=<64-byte-hex>
```

---

## 🧪 TEST

> **Precondizione**: backend in esecuzione su `localhost:3000`

```powershell
# Con Docker (backend già su, avviato da compose)
.\docker-dev.ps1 test           # tutti i test via Docker
.\docker-dev.ps1 test:smoke
.\docker-dev.ps1 test:api
.\docker-dev.ps1 test:e2e
.\docker-dev.ps1 test:regression
.\docker-dev.ps1 test:security
.\docker-dev.ps1 test:billing

# Docker diretto
docker compose run --rm tests bash run-tests.sh
docker compose run --rm tests npx tsx tests/smoke/index.test.ts

# Senza Docker (BE deve girare in locale)
bash run-tests.sh                              # suite completa
npx tsx tests/smoke/index.test.ts              # smoke
npx tsx tests/api/index.test.ts               # API integration
npx tsx tests/e2e/index.test.ts               # E2E journey
npx tsx tests/regression/index.test.ts        # regression
npx tsx tests/security/index.test.ts          # security
npx tsx tests/billing/index.test.ts           # Stripe (opzionale)
npx tsx tests/load/auth-abuse.test.ts         # load/abuse
k6 run tests/k6/load-test.js                  # k6 avanzato (richiede k6 CLI)
```

**Ordine critico (bloccanti):** smoke → tsc → regression → security
**Non bloccanti:** e2e, billing, load, ZAP

---

## 🔒 SAFETY RULES — NON VIOLARE MAI

**1. NO global node kill** — il processo `pi.dev/OpenClaw` gira su Node su Tailscale.
Questi comandi **crashano la sessione agent**:
```
# ❌ MAI FARE
taskkill /F /IM node.exe
killall node | pkill node | pkill -f node
```
**✅ Procedura corretta per liberare una porta:**
```powershell
netstat -ano | findstr :3000          # trova PID
taskkill /F /PID <PID>                # killa solo quel PID
# oppure: npx kill-port 3000
```

**2. Timeout obbligatorio** per comandi DB/rete: `timeout 180s <cmd>` (Linux) o usa `-TimeoutSec 180` su PS.

**3. Passwords via env**, mai in prompt interattivo:
```powershell
wsl -d Ubuntu bash -c "PGPASSWORD=pippo psql -h 127.0.0.1 -U eer_user -d eer_recyclepro -c 'SELECT 1;'"
```

**4. Eliminazione file**: preferire `trash` > `rm` quando possibile.

---

## 📖 DOCS DI RIFERIMENTO
- `docs/MAP.md` → schema DB completo + firma di tutti i metodi data-access
- `docs/FLOWS.md` → flow verticali (Auth, EER Search, Billing, Monitoring, ASHA)
- `.env.example` → tutte le variabili d'ambiente disponibili
- `docker-compose.yml` → architettura container completa
- `docker-dev.ps1 help` → lista comandi Docker rapidi
