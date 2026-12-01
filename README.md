# EER RecyclePro — Piattaforma SaaS B2B per Gestione Codici EER & Impianti Autorizzati

> **Applicazione Full-Stack SaaS (React 19 + TypeScript + TailwindCSS + Express 5 + PostgreSQL + Redis + Stripe + OAuth2/MFA) containerizzata con Docker, Nginx e pipeline CI/CD & DAST.**

---

## Panoramica del Progetto

**EER RecyclePro** è una piattaforma SaaS B2B per la ricerca, gestione e consultazione normativa dei **Codici EER** (Elenco Europeo Rifiuti, D.Lgs. 152/2006) e degli **impianti di riciclo e smaltimento autorizzati**, completa di pannello amministrativo CRUD, monetizzazione Stripe (pay-per-unlock e abbonamenti aziendali), autenticazione multi-fattore e suite di test automatizzati.

## Stack Tecnologico & Architettura

- **Frontend:** React 19, TypeScript, Vite, TailwindCSS, React Router, Lucide Icons, i18n, Dark Mode.
- **Backend & Sicurezza:** Node.js / Express 5, TypeScript, PostgreSQL (`pg`), Redis (rate-limiting & sessioni), JWT, Google OAuth, TOTP MFA (`otpauth`), Helmet, CORS, Swagger/OpenAPI.
- **Pagamenti & Notifiche:** Integrazione Stripe Checkout & Webhook (`@stripe/stripe-js`), Email alerts (`nodemailer` / `resend`).
- **DevOps & Quality Assurance:**
  - Multi-container `docker-compose.yml` (`frontend`, `backend`, `postgres`, `redis`, `nginx`).
  - GitHub Actions CI/CD, DAST & Test Suite (`smoke`, `api`, `e2e`, `regression`, `security`, `billing`).
  - Script di backup/restore PostgreSQL (`scripts/backup-postgres.sh`, `scripts/restore-postgres.sh`).

## Avvio Rapido (Docker / Locale)

```bash
cp .env.example .env
# Configura variabili DB, Redis, JWT e Stripe in .env

# Avvio stack containerizzato
docker compose up --build

# Oppure in locale (Frontend + Backend)
npm install
npm run dev
npm run server:ts
```

## Suite di Test

```bash
npm run test:smoke
npm run test:api
npm run test:security
npm run test:billing
npm run test:e2e
```
