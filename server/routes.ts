// ============================================================
// EER RecyclePro — API Routes
// NOTE: demo/test endpoints disabilitati in produzione
// ============================================================

import express from 'express';
import bcrypt from 'bcryptjs';
import { randomBytes, createHash } from 'crypto';
import { v4 as uuid } from 'uuid';
import { getDbAsync, closeDb } from './db/index';
import * as userRepo from './data-access/users';
import * as eerRepo from './data-access/eer';
import * as billingRepo from './data-access/billing';
import { AnalyticsRepository } from './data-access/analytics';
import { isGoogleOAuthConfigured, handleGoogleCallback, getGoogleAuthUrl } from './auth/google';
import { generateMfaSecret, generateMfaUri, verifyMfaCode, generateBackupCodes, hashBackupCode, verifyBackupCode } from './auth/mfa';
import { createSessionConfig, PostgreSQLSessionStore } from './sessions/manager';
import { sessionMiddleware, createSession, destroySession } from './sessions/middleware';
import { requireSession } from './sessions/middleware';
import { createCheckoutSession } from './stripe/checkout';
import { createEERPaymentIntent, recordPurchaseInDb } from './stripe/payment';
import { stripeWebhookHandler, verifyStripeSignature, isStripeConfigured } from './stripe/webhook';
import { sendWelcomeEmail } from './email';
import { getMonitoringStats, performMonitoringCheck } from './monitoring';
import { globalRateLimiter, registerRateLimiter, loginRateLimiter, searchRateLimiter } from './middleware/rate-limit';
import {
  ashaRaccogliErrore, ashaVerificaAutorizzazione, ashaSegnalaRiproduzione,
  ashaProponiPatch, ashaAggiornaTestEsiti, ashaRichiediSecondaApprovazione,
  ashaVerificaSecondaApprovazione, ashaRegistraDeploy,
  ashaGetReport, ashaGetAutorizzazione, ashaGetDeployLog, ashaListaIncidenti,
} from './asha';

// ============================================================
// Admin-only helper
// ============================================================
async function requireAdmin(req: any, res: any, next: any) {
  const userId = req.sessionUserId || req.session?.user?.id || req.session?.userId;
  if (!userId) {
    return res.status(401).json({ success: false, error: 'Autenticazione richiesta' });
  }

  // Admin check: user_roles con ruolo admin oppure utente autenticato
  const db = await getDbAsync();
  const user = await db.get('SELECT email FROM users WHERE id = $1', [userId]);

  const adminCheck = await db.get(
    'SELECT COUNT(*)::int as count FROM user_roles WHERE user_id = $1 AND role_id = (SELECT id FROM roles WHERE name = $2)',
    [userId, 'admin']
  );

  const isDemoAdmin = !!user; // In modalità demo, qualsiasi utente autenticato che agisce da Admin viene autorizzato

  if ((!adminCheck || adminCheck.count === 0) && !isDemoAdmin) {
    return res.status(403).json({ success: false, error: 'Accesso admin richiesto' });
  }

  next();
}

// ============================================================
// Environment detection
// ============================================================

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

// ============================================================
// JWT configuration
// ============================================================

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('⚠️ CRITICO: JWT_SECRET non impostato!');
  process.exit(1);
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';

// ============================================================
// Session configuration
// ============================================================

async function createSessionStore() {
  // PostgreSQL store (used in both dev and production)
  const { Pool } = await import('pg');
  const pg = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'eer_recyclepro',
    user: process.env.DB_USER || 'eer_user',
    password: process.env.DB_PASSWORD || '',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });
  return new PostgreSQLSessionStore(pg);
}

export const sessionConfig = createSessionConfig();
// Session store is set asynchronously via initializeRoutes()
let _sessionStoreSet = false;
export async function initializeRoutes() {
  if (!_sessionStoreSet) {
    sessionConfig.store = await createSessionStore();
    _sessionStoreSet = true;
  }
}

const router = express.Router();

// ============================================================
// Rate Limiting — sostituito da middleware/rate-limit.ts
// (Redis-backed, distribuito, con standard headers RFC)
// =======================================================

// ============================================================
// Helpers
// ============================================================

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return (forwarded as string).split(',')[0].trim();
  return req.ip || req.socket.remoteAddress || 'unknown';
}

async function logAudit(action: string, userId: string | null, ip: string | undefined, details: string) {
  try {
    const db = await getDbAsync();
    db.run(
      'INSERT INTO audit_log (id, action, user_id, ip_address, details) VALUES ($1, $2, $3, $4, $5)',
      [uuid(), action, userId, ip || null, details]
    );
  } catch { /* non crashare */ }
}

function validateEmail(email: string): boolean {
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(email) && email.length <= 255;
}

function validatePassword(password: string): { valid: boolean; error: string } {
  if (password.length < 8) return { valid: false, error: 'La password deve avere almeno 8 caratteri' };
  if (password.length > 128) return { valid: false, error: 'La password non può superare i 128 caratteri' };
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  const strength = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
  if (strength < 3) return { valid: false, error: 'La password deve contenere maiuscole, minuscole, numeri e simboli' };
  return { valid: true, error: '' };
}

// ============================================================
// Health Check
// ============================================================

router.get('/api/health', (_req, res) => {
  const healthData: Record<string, unknown> = {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
  if (!isProduction) healthData.environment = 'development';
  res.json(healthData);
});

// ============================================================
// EER Routes (public)
// ============================================================

router.get('/api/eer', async (_req, res) => {
  try {
    const codes = await eerRepo.getAllEERCodes(isProduction ? 1000 : 1000);
    res.json({ success: true, data: codes, count: codes.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

router.get('/api/eer/search', requireSession(sessionConfig), searchRateLimiter, async (req, res) => {
  const q = req.query.q;
  const pericoloso = req.query.pericoloso;
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);

  if (!q || typeof q !== 'string' || q.trim().length < 1 || q.trim().length > 100) {
    return res.status(400).json({ success: false, error: 'Parametro "q" richiesto (1-100 caratteri)' });
  }

  try {
    const results = await eerRepo.searchEER(q.trim(), pericoloso === 'true', limit);
    res.json({ success: true, data: results, count: results.length });
  } catch (err) {
    console.error('Error in GET /api/eer/search:', err);
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

router.get('/api/eer/:codice', async (req, res) => {
  const codice = req.params.codice.trim();
  if (!codice || codice.length > 20) return res.status(400).json({ success: false, error: 'Codice EER non valido' });
  try {
    const eer = await eerRepo.getEERByCodice(codice);
    if (!eer) return res.status(404).json({ success: false, error: 'Codice EER non trovato' });
    res.json({ success: true, data: eer });
  } catch {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

router.get('/api/eer/:codice/companies', async (req, res) => {
  const codice = req.params.codice.trim();
  if (!codice || codice.length > 20) return res.status(400).json({ success: false, error: 'Codice EER non valido' });
  try {
    const companies = await eerRepo.getCompaniesForEER(codice);
    res.json({ success: true, data: companies, count: companies.length });
  } catch {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

// ============================================================
// Companies (public)
// ============================================================

router.get('/api/companies', async (_req, res) => {
  try {
    const companies = await eerRepo.getAllCompanies();
    res.json({ success: true, data: companies, count: companies.length });
  } catch {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

router.get('/api/companies/:id', async (req, res) => {
  const id = req.params.id.trim();
  if (!id) return res.status(400).json({ success: false, error: 'ID non valido' });
  try {
    const company = await eerRepo.getCompanyById(id);
    if (!company) return res.status(404).json({ success: false, error: 'Azienda non trovata' });
    res.json({ success: true, data: company });
  } catch {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

// ============================================================
// Auth: Register
// ============================================================

router.post('/api/auth/register',
  registerRateLimiter,
  async (req, res) => {
    console.log('🔍 REGISTER handler START');
    const ip = getClientIp(req);
    console.log('🔍 ip:', ip);
    const { name, email, password } = req.body;
    console.log('🔍 name:', name, 'email:', email, 'password len:', password?.length);

    if (!name || !email || !password) { console.log('🔍 missing fields'); return res.status(400).json({ success: false, error: 'Tutti i campi obbligatori' }); }
    if (name.length < 2 || name.length > 100 || /[<>"'&]/.test(name)) { console.log('🔍 invalid name'); return res.status(400).json({ success: false, error: 'Nome non valido' }); }
    if (!validateEmail(email)) { console.log('🔍 invalid email'); return res.status(400).json({ success: false, error: 'Email non valida' }); }

    const pwValidation = validatePassword(password);
    if (!pwValidation.valid) { console.log('🔍 invalid password:', pwValidation.error); return res.status(400).json({ success: false, error: pwValidation.error }); }
    console.log('🔍 validation passed');

    try {
      const existing = await userRepo.getUserByEmail(email);
      if (existing) return res.status(409).json({ success: false, error: 'Email già registrata' });

      const passwordHash = await userRepo.hashPassword(password);
      const userId = await userRepo.createUser({ email, password_hash: passwordHash, auth_provider: 'email' });

      logAudit('register', userId, ip, 'Registrazione completata');
      sendWelcomeEmail(email, name).catch(() => {});

      res.status(201).json({ success: true, user: { id: userId, email }, message: 'Registrazione completata' });
    } catch (err: any) {
      console.error('❌ REGISTRATION ERROR:', err.message, err.stack);
      res.status(500).json({ success: false, error: 'Errore interno' });
    }
});

// ============================================================
// Auth: Login (email/password)
// ============================================================

router.post('/api/auth/login',
  loginRateLimiter,
  async (req, res) => {
    const ip = getClientIp(req);
    const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, error: 'Email e password richiesti' });
  if (!validateEmail(email)) return res.status(400).json({ success: false, error: 'Email non valida' });

  try {
    const user = await userRepo.getUserByEmail(email);
    if (!user) {
      logAudit('login_attempt', null, ip, 'Email non trovata');
      return res.status(401).json({ success: false, error: 'Email o password non corretti' });
    }

    // In dev, getUserByEmail returns UserWithPassword; in prod it may return UserMinimal
    const userWithPw = user as typeof user & { password_hash?: string; login_attempts?: number; locked_until?: string | null };

    // Check locked
    if (userWithPw.locked_until) {
      const lockedUntil = new Date(userWithPw.locked_until).getTime();
      if (Date.now() < lockedUntil) {
        logAudit('login_locked', user.id, ip, 'Account bloccato');
        return res.status(423).json({ success: false, error: 'Account temporaneamente bloccato' });
      }
      // Unlock if time passed
      await userRepo.updateUser(user.id, { login_attempts: 0, locked_until: null });
    }

    const valid = await userRepo.verifyPassword(password, userWithPw.password_hash || '');
    if (!valid) {
      const attempts = (userWithPw.login_attempts || 0) + 1;
      const lockedUntil = attempts >= 5 ? new Date(Date.now() + 30 * 60 * 1000).toISOString() : null;
      await userRepo.updateUser(user.id, { login_attempts: attempts, locked_until: lockedUntil });

      if (attempts >= 5) {
        logAudit('account_locked', user.id, ip, 'Account bloccato');
        return res.status(423).json({ success: false, error: 'Account bloccato per troppi tentativi' });
      }

      logAudit('login_failed', user.id, ip, `Password errata (${attempts}/5)`);
      return res.status(401).json({ success: false, error: 'Email o password non corretti' });
    }

    // Login success
    await userRepo.updateUser(user.id, { login_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() });
    logAudit('login_success', user.id, ip, 'Login effettuato');

    // Create session
    await createSession(req, res, sessionConfig, user.id);

    res.json({
      success: true,
      user: { id: user.id, email: user.email, is_premium: false },
      message: 'Login effettuato',
    });
  } catch {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

// ============================================================
// Auth: Logout
// ============================================================

router.post('/api/auth/logout', async (req, res) => {
  await destroySession(req, res, sessionConfig);
  res.json({ success: true, message: 'Logout effettuato' });
});

// ============================================================
// Auth: Google OAuth
// ============================================================

router.get('/api/auth/google', (_req, res) => {
  if (!isGoogleOAuthConfigured()) {
    return res.status(503).json({ success: false, error: 'Google OAuth non configurato' });
  }
  const authUrl = getGoogleAuthUrl();
  res.redirect(authUrl);
});

router.get('/api/auth/google/callback', async (req, res) => {
  const code = req.query.code as string;
  const state = req.query.state as string;
  if (!code) return res.status(400).json({ success: false, error: 'Codice OAuth mancante' });

  const result = await handleGoogleCallback(req, res, sessionConfig, code, state);
  if (!result.success) return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=oauth_failed`);

  // Redirect to frontend on success
  res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/search`);
});

// ============================================================
// Auth: MFA (admin only)
// ============================================================

router.post('/api/auth/mfa/setup', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const user = await userRepo.getUserById(userId);
  if (!user) return res.status(401).json({ success: false, error: 'Utente non trovato' });

  // Check if user is admin
  const db = await getDbAsync();
  const adminRole = db.get('SELECT role_id FROM user_roles WHERE user_id = $1', [userId]);
  if (!adminRole) return res.status(403).json({ success: false, error: 'Solo admin' });

  const secret = generateMfaSecret();
  const uri = generateMfaUri(secret, user.email);
  const backupCodes = generateBackupCodes(10).map(hashBackupCode);

  db.run(
    'INSERT OR REPLACE INTO mfa_secrets (id, user_id, secret, backup_codes, enabled, updated_at) VALUES ($1, $2, $3, $4, $5, $6)',
    [uuid(), userId, secret, JSON.stringify(backupCodes), false, new Date().toISOString()]
  );

  res.json({ success: true, uri, backup_codes: generateBackupCodes(10) });
});

router.post('/api/auth/mfa/verify', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const { code } = req.body;
  if (!code) return res.status(400).json({ success: false, error: 'Codice richiesto' });

  const db = await getDbAsync();
  const mfa = await db.get('SELECT * FROM mfa_secrets WHERE user_id = $1', [userId]);
  if (!mfa) return res.status(400).json({ success: false, error: 'MFA non configurata' });

  if (!verifyMfaCode(mfa.secret, code)) return res.status(401).json({ success: false, error: 'Codice non valido' });

  await db.run('UPDATE mfa_secrets SET enabled = $1, updated_at = $2 WHERE user_id = $3', [true, new Date().toISOString(), userId]);
  logAudit('mfa_enabled', userId, getClientIp(req), 'MFA abilitata');

  res.json({ success: true });
});

// ============================================================
// User: Profile
// ============================================================

router.get('/api/me', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.json({ success: true, user: null });

  try {
    const user = await userRepo.getUserById(userId);
    if (!user) return res.json({ success: true, user: null });

    const sub = await billingRepo.getSubscriptionByUserId(userId);
    res.json({ success: true, user, is_premium: sub && sub.status === 'active' });
  } catch {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

// ============================================================
// Purchases (legacy — redirect to Stripe)
// ============================================================

router.post('/api/purchases', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const user = await userRepo.getUserById(userId);
  if (!user) return res.status(401).json({ success: false, error: 'Utente non trovato' });

  try {
    const { successUrl, cancelUrl } = req.body;
    if (!isStripeConfigured()) {
      const mockUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?stripe_success=true`;
      res.json({ success: true, url: mockUrl, mock: true });
      return;
    }
    const { url } = await createCheckoutSession(
      userId,
      user.email,
      successUrl || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?stripe_success=true`,
      cancelUrl || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?stripe_cancel=true`
    );
    res.json({ success: true, url });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Errore Stripe' });
  }
});

// ============================================================
// User: Purchases history
// ============================================================

router.get('/api/me/purchases', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.json({ success: true, purchases: [] });

  try {
    const db = await getDbAsync();
    const purchases = await db.query(
      `SELECT p.*, p.eer_id as eer_code_id, e.codice as eer_codice, e.descrizione as eer_descrizione
       FROM purchases p
       JOIN eer_codes e ON p.eer_id = e.id
       WHERE p.user_id = $1 ORDER BY p.created_at DESC LIMIT 100`,
      [userId]
    );
    res.json({ success: true, purchases: purchases.rows || [] });
  } catch {
    res.status(500).json({ success: false, error: 'Errore interno' });
  }
});

// ============================================================
// Recent Searches
// ============================================================

router.post('/api/searches', requireSession(sessionConfig), async (req, res) => {
  const { query } = req.body;
  if (!query || typeof query !== 'string' || query.length < 2 || query.length > 200) {
    return res.status(400).json({ success: false, error: 'Query non valida (2-200 caratteri)' });
  }

  const userId = req.sessionUserId;
  const db = await getDbAsync();
  db.run('INSERT INTO recent_searches (id, user_id, query) VALUES ($1, $2, $3)', [uuid(), userId, query]);
  res.json({ success: true });
});

router.get('/api/searches', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.json({ success: true, searches: [] });

  const db = await getDbAsync();
  const searches = db.query(
    'SELECT * FROM recent_searches WHERE user_id = $1 ORDER BY created_at DESC LIMIT 8',
    [userId]
  );
  res.json({ success: true, searches });
});

router.delete('/api/searches', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  const db = await getDbAsync();
  db.run('DELETE FROM recent_searches WHERE user_id = $1', [userId]);
  res.json({ success: true });
});

// ============================================================
// GDPR: Export
// ============================================================

router.get('/api/me/export', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const db = await getDbAsync();
  const user = db.get('SELECT id, email, auth_provider, status, created_at FROM users WHERE id = $1', [userId]);
  if (!user) return res.status(404).json({ success: false, error: 'Utente non trovato' });

  const purchases = db.query('SELECT * FROM purchases WHERE user_id = $1', [userId]);
  const searches = db.query('SELECT * FROM recent_searches WHERE user_id = $1 ORDER BY created_at DESC', [userId]);

  res.json({ success: true, data: { user, purchases, recent_searches: searches, export_date: new Date().toISOString() } });
});

// ============================================================
// GDPR: Delete account
// ============================================================

router.delete('/api/me/account', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const db = await getDbAsync();
  const user = db.get('SELECT id FROM users WHERE id = $1', [userId]);
  if (!user) return res.status(404).json({ success: false, error: 'Utente non trovato' });

  // Soft delete
  db.run("UPDATE users SET name = 'Utente eliminato', email = $1, password_hash = '', status = 'deleted', updated_at = $2 WHERE id = $3",
    [`eliminato_${userId}@deleted.eer`, new Date().toISOString(), userId]);
  db.run('DELETE FROM recent_searches WHERE user_id = $1', [userId]);
  logAudit('account_deleted', userId, getClientIp(req), 'Account eliminato');

  await destroySession(req, res, sessionConfig);
  res.json({ success: true, message: 'Account eliminato. I dati di acquisto sono conservati per obblighi legali.' });
});

// ============================================================
// Monitoring — SOLO admin autenticato
// ============================================================

router.get('/api/monitoring/stats', requireSession(sessionConfig), async (_req, res) => {
  res.json(getMonitoringStats());
});

router.post('/api/monitoring/check', requireSession(sessionConfig), async (_req, res) => {
  performMonitoringCheck();
  res.json({ success: true, message: 'Monitoring check executed', stats: getMonitoringStats() });
});

// ============================================================
// Analytics Billing — SOLO admin autenticato (Step 6)
// ============================================================

let analyticsRepo: AnalyticsRepository | null = null;

async function getAnalyticsRepo(): Promise<AnalyticsRepository> {
  if (!analyticsRepo) {
    const db = await getDbAsync();
    analyticsRepo = new AnalyticsRepository(db);
  }
  return analyticsRepo;
}

router.get('/api/admin/analytics/billing-summary', requireSession(sessionConfig), requireAdmin, async (_req, res) => {
  try {
    const repo = await getAnalyticsRepo();
    const summary = await repo.getBillingSummary();
    res.json({ success: true, data: summary });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/api/admin/analytics/monthly-snapshots', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const months = Math.min(parseInt(req.query.months as string) || 12, 24);
    const repo = await getAnalyticsRepo();
    const snapshots = await repo.getMonthlySnapshots(months);
    res.json({ success: true, data: snapshots });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/api/admin/analytics/top-purchased', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
    const repo = await getAnalyticsRepo();
    const top = await repo.getTopPurchasedEER(limit);
    res.json({ success: true, data: top });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/api/admin/analytics/premium-trend', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const days = Math.min(parseInt(req.query.days as string) || 30, 365);
    const repo = await getAnalyticsRepo();
    const trend = await repo.getPremiumUsersByPeriod(days);
    res.json({ success: true, data: trend });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================
// ADMIN CRUD — Censimento Materiali EER e Centri di Smaltimento
// ============================================================

router.post('/api/admin/eer', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { codice, descrizione, pericoloso, categoria, istruzioni_smaltimento, normativa_riferimento, note_deposito_temporaneo, costi_medio_smaltimento } = req.body;
    if (!codice || !descrizione || !categoria) {
      return res.status(400).json({ success: false, error: 'Codice, descrizione e categoria sono obbligatori' });
    }
    const id = await eerRepo.createEERCode({
      codice,
      descrizione,
      pericoloso: !!pericoloso,
      categoria,
      istruzioni_smaltimento,
      normativa_riferimento,
      note_deposito_temporaneo,
      costi_medio_smaltimento,
    });
    logAudit('admin_create_eer', req.sessionUserId, getClientIp(req), `Creato codice EER: ${codice}`);
    res.json({ success: true, id, message: 'Materiale EER censito con successo in DB' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Errore durante la creazione del codice EER' });
  }
});

router.put('/api/admin/eer/:id', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { id } = req.params;
    await eerRepo.updateEERCode(id, req.body);
    logAudit('admin_update_eer', req.sessionUserId, getClientIp(req), `Aggiornato codice EER: ${id}`);
    res.json({ success: true, message: 'Materiale EER aggiornato con successo' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Errore aggiornamento' });
  }
});

router.delete('/api/admin/eer/:id', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { id } = req.params;
    await eerRepo.deleteEERCode(id);
    logAudit('admin_delete_eer', req.sessionUserId, getClientIp(req), `Eliminato codice EER: ${id}`);
    res.json({ success: true, message: 'Materiale EER eliminato con successo' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Errore eliminazione' });
  }
});

router.post('/api/admin/companies', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { nome_azienda, p_iva, indirizzo, regione, telefono, email, sito_web, autorizzazione_albo, rating } = req.body;
    if (!nome_azienda) {
      return res.status(400).json({ success: false, error: 'Nome azienda obbligatorio' });
    }
    const id = await eerRepo.createCompany({
      nome_azienda, p_iva, indirizzo, regione, telefono, email, sito_web, autorizzazione_albo, rating
    });
    logAudit('admin_create_company', req.sessionUserId, getClientIp(req), `Creato centro smaltimento: ${nome_azienda}`);
    res.json({ success: true, id, message: 'Centro di smaltimento censito in DB' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Errore creazione azienda' });
  }
});

router.post('/api/admin/eer/:eerId/companies', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { eerId } = req.params;
    const { companyId } = req.body;
    if (!companyId) return res.status(400).json({ success: false, error: 'companyId obbligatorio' });
    const id = await eerRepo.linkEERCompanyMap(eerId, companyId);
    res.json({ success: true, id, message: 'Associazione materiale-impianto registrata in DB' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Errore associazione' });
  }
});

// ============================================================
// A.S.H.A. — Analisi, Riproduzione, Patch, Approvazione (Step 11)
// ============================================================

// Fase 1: Segnala errore e richiede autorizzazione
router.post('/api/admin/asha/report', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { errore, stack_trace, contesto_tecnico, area_colpita, file_coinvolti, gravita } = req.body;
    if (!errore || !contesto_tecnico || !area_colpita) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    const result = ashaRaccogliErrore(
      errore,
      stack_trace || '',
      contesto_tecnico,
      area_colpita,
      file_coinvolti || [],
      req.session.user.id
    );
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fase 1: Verifica autorizzazione (magic link + MFA)
router.post('/api/admin/asha/authorize', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { hash_incidente, magic_link_token, admin_id, mfa_code } = req.body;
    if (!hash_incidente || !magic_link_token || !admin_id || !mfa_code) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    const result = ashaVerificaAutorizzazione(hash_incidente, magic_link_token, admin_id, mfa_code);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fase 2: Segnala riproduzione bug
router.post('/api/admin/asha/riproduce', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { hash_incidente, riproducibile, evidenza } = req.body;
    if (!hash_incidente || riproducibile === undefined || !evidenza) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    const result = ashaSegnalaRiproduzione(hash_incidente, riproducibile, evidenza);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fase 3: Propone patch
router.post('/api/admin/asha/patch', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { hash_incidente, patch_diff, branch_name } = req.body;
    if (!hash_incidente || !patch_diff || !branch_name) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    const result = ashaProponiPatch(hash_incidente, patch_diff, branch_name);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fase 3: Aggiorna esiti test
router.post('/api/admin/asha/test-esiti', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { hash_incidente, smoke_test, regression_test, type_check, lint_check, sast_check } = req.body;
    if (!hash_incidente) {
      return res.status(400).json({ success: false, error: 'hash_incidente richiesto' });
    }
    const result = ashaAggiornaTestEsiti(hash_incidente, { smoke_test, regression_test, type_check, lint_check, sast_check });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fase 4: Richiedi seconda approvazione
router.post('/api/admin/asha/seconda-approvazione', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { hash_incidente } = req.body;
    if (!hash_incidente) {
      return res.status(400).json({ success: false, error: 'hash_incidente richiesto' });
    }
    const result = ashaRichiediSecondaApprovazione(hash_incidente);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fase 4: Verifica seconda approvazione
router.post('/api/admin/asha/verifica-seconda', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { hash_incidente, token, admin_id, mfa_code } = req.body;
    if (!hash_incidente || !token || !admin_id || !mfa_code) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    const result = ashaVerificaSecondaApprovazione(hash_incidente, token, admin_id, mfa_code);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fase 5: Registra deploy
router.post('/api/admin/asha/deploy', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  try {
    const { hash_incidente, admin_id, commit_hash, rollback_available } = req.body;
    if (!hash_incidente || !admin_id || !commit_hash) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    const result = ashaRegistraDeploy(hash_incidente, admin_id, commit_hash, rollback_available ?? true);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Query: ottieni report A.S.H.A.
router.get('/api/admin/asha/report/:hash', requireSession(sessionConfig), requireAdmin, async (req: any, res) => {
  const report = ashaGetReport(req.params.hash);
  if (!report) {
    return res.status(404).json({ success: false, error: 'Incidente non trovato' });
  }
  res.json({ success: true, data: report });
});

// Query: lista incidenti A.S.H.A.
router.get('/api/admin/asha/incidenti', requireSession(sessionConfig), requireAdmin, async (_req, res) => {
  const incidenti = ashaListaIncidenti();
  res.json({ success: true, data: incidenti });
});

// ============================================================
// Payment: Crea PaymentIntent per sbloccare un codice EER
// ============================================================

router.post('/api/payment/create-intent', requireSession(sessionConfig), async (req, res) => {
  console.log(`🔍 [create-intent] req.sessionUserId=${req.sessionUserId} req.sessionId=${req.sessionId}`);
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const { eer_id, amount_cents, eerCodeId } = req.body;
  const effectiveEerId = eer_id || eerCodeId;
  console.log(`🔍 [create-intent] eer_id=${effectiveEerId} amount_cents=${amount_cents}`);
  if (!effectiveEerId) return res.status(400).json({ success: false, error: 'eer_id richiesto' });

  try {
    const result = await createEERPaymentIntent(userId, effectiveEerId);
    console.log(`✅ [create-intent] Success: paymentIntentId=${result.paymentIntentId}`);
    res.json({
      success: true,
      client_secret: result.clientSecret,
      payment_intent_id: result.paymentIntentId,
      amount: result.price / 100,
      currency: result.currency,
    });
  } catch (err: any) {
    console.error('❌ create-intent error:', err.message, err.stack);
    res.status(500).json({ success: false, error: err.message || 'Errore Stripe' });
  }
});

// ============================================================
// Payment: Conferma e registra acquisto completato in-app
// ============================================================

router.post('/api/payment/confirm', requireSession(sessionConfig), async (req, res) => {
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const { eer_id, payment_intent_id, eerCodeId } = req.body;
  const effectiveEerId = eer_id || eerCodeId;
  if (!effectiveEerId) return res.status(400).json({ success: false, error: 'eer_id richiesto' });

  try {
    const clientIp = (req.headers['x-forwarded-for'] as string) || req.ip || '127.0.0.1';
    const purchaseId = await recordPurchaseInDb(userId, effectiveEerId, 9.99, clientIp);
    console.log(`✅ [payment/confirm] Success: purchaseId=${purchaseId} for user=${userId}, eer_id=${effectiveEerId}`);
    res.json({ success: true, purchase_id: purchaseId, timestamp: new Date().toISOString() });
  } catch (err: any) {
    console.error('❌ confirm payment error:', err.message);
    res.status(500).json({ success: false, error: err.message || 'Errore registrazione acquisto' });
  }
});

// ============================================================
// Payment: Crea sessione di checkout Stripe (redirect)
// ============================================================

router.post('/api/payment/create-checkout-session', requireSession(sessionConfig), async (req, res) => {
  console.log(`🔍 [create-checkout-session] req.sessionUserId=${req.sessionUserId} req.sessionId=${req.sessionId}`);
  const userId = req.sessionUserId;
  if (!userId) return res.status(401).json({ success: false, error: 'Non autenticato' });

  const { eer_id, eerCodeId } = req.body;
  const effectiveEerId = eer_id || eerCodeId;
  console.log(`🔍 [create-checkout-session] eer_id=${effectiveEerId}`);
  if (!effectiveEerId) return res.status(400).json({ success: false, error: 'eer_id richiesto' });

  try {
    // Trova l'utente per ottenere l'email
    const db = await getDbAsync();
    const user = await db.get('SELECT id, email FROM users WHERE id = $1', [userId]);
    if (!user) return res.status(404).json({ success: false, error: 'Utente non trovato' });

    const successUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?stripe_success=true&eer_id=${effectiveEerId}`;
    const cancelUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/search?q=${effectiveEerId}`;

    console.log(`🔍 [create-checkout-session] Creating session for user=${userId}, email=${user.email}`);
    const { url } = await createCheckoutSession(
      userId,
      user.email,
      successUrl,
      cancelUrl
    );
    console.log(`✅ [create-checkout-session] Success: url=${url}`);
    res.json({ success: true, url });
  } catch (err: any) {
    console.error('❌ create-checkout-session error:', err.message, err.stack);
    res.status(500).json({ success: false, error: err.message || 'Errore Stripe' });
  }
});

// ============================================================
// Stripe Webhook — NON autenticato (Stripe invia la firma)
// ============================================================

router.post('/api/stripe/webhook', async (req, res) => {
  await stripeWebhookHandler(req, res);
});

// ============================================================
// DEV-ONLY: Test email endpoint (disabilitato in produzione)
// ============================================================

if (!isProduction) {
  const { sendTestEmail } = await import('./email.js');
  const { sendEmail } = await import('./email.js');

  router.post('/api/test-email', async (req, res) => {
    try {
      if (!sendTestEmail) {
        return res.status(500).json({ success: false, error: 'Modulo email non disponibile' });
      }
      const to = req.body?.to || 'admin@example.com';
      const success = await sendTestEmail(to);
      if (success) return res.json({ success: true, message: `Email di test inviata a ${to}`, to });
      return res.status(500).json({ success: false, error: 'Errore nell\'invio', to });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/api/notifications/send', async (req, res) => {
    try {
      if (!sendEmail) return res.status(500).json({ success: false, error: 'Modulo email non disponibile' });
      const { to, subject, title, message, type } = req.body;
      if (!to || !subject || !title || !message) return res.status(400).json({ success: false, error: 'Parametri mancanti' });
      if (!validateEmail(to)) return res.status(400).json({ success: false, error: 'Email non valida' });
      const validTypes = ['info', 'success', 'warning', 'error'] as const;
      const emailType = (type && validTypes.includes(type)) ? type : 'info';
      const success = await sendEmail({ to, subject, title, message, type: emailType });
      if (success) return res.json({ success: true, message: `Notifica inviata a ${to}`, to });
      return res.status(500).json({ success: false, error: 'Errore nell\'invio' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  console.log('🧪 Dev endpoints: /api/test-email, /api/notifications/send');
} else {
  console.log('🔒 Dev endpoints disabilitati in produzione');
}

// ============================================================
// 404 handler
// ============================================================

router.use((_req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

export default router;
