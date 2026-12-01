# FLOWS — Vertical Flows Reference

> Auth, EER Search, Billing, Monitoring, ASHA. Safety rules → `AGENTS.md`.

## 1. AUTH & SESSION
1. **Register**: `POST /api/auth/register` → schema validate → bcrypt hash → INSERT users. Limiter: `registerRateLimiter`.
2. **Login**: `POST /api/auth/login` → check `locked_until` → bcrypt verify → session create → cookie set. Limiter: 10 fail/15m → lock.
3. **Google OAuth**: `GET /api/auth/google` → state gen → redirect. Callback: swap code → profile → upsert users → session cookie.
4. **Session**: DB-backed `sessions` table. Cookie: HttpOnly+Secure(prod)+SameSite=strict, max-age 15m. Rotation ogni request. IP binding: mismatch → revoke.
5. **Logout**: `POST /api/auth/logout` → DB revoke → clear cookie.
6. **MFA (admin)**: `POST /api/auth/mfa/setup` → TOTP secret + 10 backup codes (SHA256). `POST /api/auth/mfa/verify` → enable flag.
7. **GDPR**: `GET /api/me/export` → all user data. `DELETE /api/me/account` → soft delete (status='deleted').

---

## 2. EER SEARCH
- `GET /api/eer` → list first 1000 (public, no auth)
- `GET /api/eer/search?q=&pericoloso=` → wildcard-safe query, rate limited, session required
- `GET /api/eer/:codice` → detail
- `GET /api/eer/:codice/companies` → companies via `eer_company_map` ORDER BY rating DESC
- `GET /api/companies/:id` → company detail

---

## 3. BILLING (Stripe)
1. **Checkout**: `POST /api/purchases` → `stripe.checkout.sessions.create` → return URL → client redirect.
2. **History**: `GET /api/me/purchases` → local subscriptions + invoices.
3. **Webhook** `POST /api/stripe/webhook`:
   - Signature verify → idempotency check via `stripe_events.stripe_event_id`
   - `checkout.session.completed` → link user in `billing_customers`
   - `customer.subscription.created/updated` → upsert `subscriptions`
   - `customer.subscription.deleted` → status=canceled
   - `invoice.paid` → create `invoices` + grant premium
   - `invoice.payment_failed` → notify + fail status

---

## 4. MONITORING
- Ogni request → `trackRequest(timeMs, isError, ip)` → sliding window 60s in memory
- Thresholds: RPM>60 OR latency>500ms OR errorRate>5% OR IP>50rpm → `sendMonitoringAlert` via Resend (cooldown 5m)
- `GET /api/monitoring/stats` → metriche live
- `POST /api/monitoring/check` → trigger manuale

---

## 5. ASHA WORKFLOW (Bug Remediation)
ASHA = Analysis → Staging → Hardening → Approval. Double-admin approval per hotfix deploy.

| Phase | Endpoint | Action |
|-------|----------|--------|
| 1. Report | server registra errore | `ashaRaccogliErrore` → hash + magic link |
| 2. Auth1 | `POST /api/admin/asha/authorize` | admin1 input token → abilita staging |
| 3. Riproduzione | `POST /api/admin/asha/riproduce` | sandbox → `riproducibile=true` |
| 4. Patch | `POST /api/admin/asha/patch` | log diff |
| 5. Test | `POST /api/admin/asha/test-esiti` | smoke+regression+tsc+lint+SAST |
| 6. Auth2 | `POST /api/admin/asha/seconda-approvazione` | genera token → email admin2 |
| 7. Verify | `POST /api/admin/asha/verifica-seconda` | admin2 input → status=approved |
| 8. Deploy | `POST /api/admin/asha/deploy` | merge+pull+restart → ASHADeployLog |
| 9. History | `GET /api/admin/asha/incidenti` | lista remediations |
