# MAP — Methods Reference

> Riferimento rapido alle firme dei metodi. Schema DB e struttura file → `AGENTS.md`.

## server/db/index.ts
- `getDbAsync(): Promise<DBAdapter>` — singleton pool PG
- `getDb(): DBAdapter` — sync version (solo per compat legacy)
- `closeDb(): Promise<void>`

**DBAdapter interface:**
- `query<T>(sql, params?): Promise<T[]>`
- `get<T>(sql, params?): Promise<T | undefined>`
- `run(sql, params?): Promise<{changes,lastId?}>`
- `exec(sql): Promise<void>`
- `transaction<T>(fn: (client) => Promise<T>): Promise<T>`

---

## server/data-access/users.ts
- `createUser(input: CreateUserInput): Promise<string>` — returns id
- `getUserByEmail(email): Promise<UserMinimal|UserWithPassword|null>`
- `getUserById(id): Promise<UserMinimal|null>`
- `getUserByAuthProvider(provider, providerId): Promise<UserMinimal|null>`
- `updateUser(id, input: UpdateUserInput): Promise<void>`
- `hashPassword(password): Promise<string>`
- `verifyPassword(password, hash): Promise<boolean>`

---

## server/data-access/eer.ts
- `getAllEERCodes(limit?): Promise<EERCode[]>`
- `getEERByCodice(codice): Promise<EERCode|null>`
- `searchEER(q, pericoloso?, limit?): Promise<EERCode[]>` — wildcard safe
- `getCompaniesForEER(codice): Promise<any[]>` — sorted by rating DESC
- `getAllCompanies(): Promise<any[]>`
- `getCompanyById(id): Promise<any|null>`

---

## server/data-access/billing.ts
- `createBillingCustomer(userId, stripeCustomerId): Promise<string>`
- `getBillingCustomerByUserId(userId): Promise<BillingCustomer|null>`
- `getBillingCustomerByStripeId(stripeId): Promise<BillingCustomer|null>`
- `createSubscription(userId, subId, priceId): Promise<string>`
- `updateSubscription(subId, data: Partial<Subscription>): Promise<void>`
- `getSubscriptionByUserId(userId): Promise<Subscription|null>`
- `getSubscriptionByStripeId(subId): Promise<Subscription|null>`
- `createInvoice(data): Promise<string>`
- `hasProcessedStripeEvent(eventId): Promise<boolean>` — idempotency
- `logStripeEvent(eventId, type, status, hash): Promise<void>`

---

## server/data-access/analytics.ts (class AnalyticsRepository)
- `getBillingSummary(): Promise<BillingSummary>`
- `getMonthlySnapshots(limit?): Promise<MonthlyBillingSnapshot[]>`
- `getTopPurchasedCodes(limit?): Promise<any[]>`
- `getPremiumTrend(limit?): Promise<any[]>`

---

## server/asha.ts
- `ashaRaccogliErrore(err, stack, context, area, files, adminId): {hash,authId,magicLink}`
- `ashaAutorizzaRemediation(token, adminId): boolean`
- `ashaRiprovaBug(hash): boolean`
- `ashaApplicaPatch(hash, branch, diff): boolean`
- `ashaRegistraTest(hash, testType, success): boolean`
- `ashaSecondaApprovazione(hash, adminId): string`
- `ashaVerificaApprovazione(hash, token): boolean`
- `ashaDeploy(hash, adminId, commitHash): Promise<ASHADeployLog>`

---

## server/email.ts
- `sendEmail(to, subject, html): Promise<boolean>`
- `sendWelcomeEmail(to, userName): Promise<boolean>`
- `sendPurchaseConfirmationEmail(to, userName, eerCode, amount, id): Promise<boolean>`
- `sendMonitoringAlert(title, message, severity): Promise<boolean>`

---

## server/monitoring.ts
- `initMonitoring(): void` — avvia setInterval checker
- `trackRequest(timeMs, isError, ip): void`
- `getStats(): object` — metriche correnti + storia alert
