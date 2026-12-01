// ============================================================
// EER RecyclePro — Journey Test End-to-End (Step 12.2)
// Flussi utente reali che simulano il comportamento effettivo
// ============================================================

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import https from 'https';
import http from 'http';
import { randomBytes } from 'crypto';

const BASE_URL = 'http://localhost:3000';
const TEST_PREFIX = `test-${randomBytes(4).toString('hex')}`;

function fetchUrl(path: string, options: { method?: string; body?: any; credentials?: string } = {}): Promise<{ status: number; body: any; headers: any; cookies: string[] }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const client = url.protocol === 'https:' ? https : http;
    const opts: any = {
      method: options.method || 'GET',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'EER-RecyclePro-Test/1.0' },
    };
    if (options.credentials) opts.headers['Cookie'] = options.credentials;
    if (options.body) opts.headers['Content-Length'] = Buffer.byteLength(JSON.stringify(options.body));
    const req = client.request(url.toString(), opts, (res) => {
      let body = '';
      const cookies: string[] = [];
      if (res.headers['set-cookie']) {
        Array.isArray(res.headers['set-cookie'])
          ? cookies.push(...res.headers['set-cookie'])
          : cookies.push(res.headers['set-cookie']);
      }
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        let parsed;
        try { parsed = JSON.parse(body); } catch { parsed = body; }
        resolve({ status: res.statusCode || 0, body: parsed, headers: res.headers, cookies });
      });
    });
    req.on('error', reject);
    if (options.body) req.write(JSON.stringify(options.body));
    req.end();
  });
}

function extractSessionCookie(cookies: string[]): string | null {
  const cookie = cookies.find(c => c.startsWith('eer_session='));
  return cookie ? cookie.split(';')[0] : null;
}

describe('🚶 Journey Test — Flussi Utente Reali', () => {
  let sessionCookie: string | null = null;
  let testEmail: string;
  let testPassword: string;

  before(async () => {
    testEmail = `${TEST_PREFIX}@test.eer-recyclepro.it`;
    testPassword = `Passw0rd!${randomBytes(4).toString('hex')}`;
  });

  after(async () => {
    // Cleanup: cancella account di test
    if (sessionCookie) {
      await fetchUrl('/api/me/account', { method: 'DELETE', credentials: sessionCookie });
    }
  });

  describe('1. Registrazione fallback con utente temporaneo', () => {
    it('registra nuovo utente', async () => {
      const { status, body } = await fetchUrl('/api/auth/register', {
        method: 'POST',
        body: { name: 'Test User', email: testEmail, password: testPassword },
      });
      assert.ok([200, 201].includes(status), `Registrazione fallita: ${status}`);
      assert.ok(body.success, `body.success atteso: ${JSON.stringify(body)}`);
      assert.ok(body.user, `body.user atteso: ${JSON.stringify(body)}`);
    });
  });

  describe('2. Login fallback email/password', () => {
    it('login con credenziali corrette', async () => {
      const { status, body, cookies } = await fetchUrl('/api/auth/login', {
        method: 'POST',
        body: { email: testEmail, password: testPassword },
      });
      assert.ok([200, 201].includes(status), `Login fallito: ${status} - ${JSON.stringify(body)}`);
      assert.ok(body.success, `body.success atteso: ${JSON.stringify(body)}`);
      assert.ok(body.user, `body.user atteso: ${JSON.stringify(body)}`);
      sessionCookie = extractSessionCookie(cookies);
      assert.ok(sessionCookie, 'Session cookie deve essere impostato. Cookies: ' + JSON.stringify(cookies));
    });

    it('login fallito con password errata', async () => {
      const { status } = await fetchUrl('/api/auth/login', {
        method: 'POST',
        body: { email: testEmail, password: 'wrongpassword123!' },
      });
      assert.strictEqual(status, 401);
    });
  });

  describe('3. Accesso a endpoint protetto con sessione valida', () => {
    it('GET /api/me restituisce utente', async () => {
      const { status, body } = await fetchUrl('/api/me', { credentials: sessionCookie || '' });
      assert.strictEqual(status, 200);
      assert.ok(body.success);
      assert.ok(body.user);
      assert.ok(body.user.email);
    });
  });

  describe('4. Verifica 401/403 senza auth o con ruolo errato', () => {
    it('GET /api/me senza auth → 401', async () => {
      const { status } = await fetchUrl('/api/me');
      assert.strictEqual(status, 401);
    });

    it('GET /api/admin/analytics senza auth → 401', async () => {
      const { status } = await fetchUrl('/api/admin/analytics/billing-summary');
      assert.strictEqual(status, 401);
    });
  });

  describe('5. Ricerca pubblica EER', () => {
    it('GET /api/eer/search con query valida', async () => {
      const { status, body } = await fetchUrl('/api/eer/search?q=metalli', { credentials: sessionCookie || '' });
      assert.strictEqual(status, 200);
      assert.ok(body.results || body.data);
    });

    it('GET /api/eer/200101 ritorna dettagli', async () => {
      const { status, body } = await fetchUrl('/api/eer/200101');
      assert.strictEqual(status, 200);
      assert.ok(body.data);
    });
  });

  describe('6. Apertura dettaglio EER con paywall', () => {
    it('dettaglio EER accessibile (anche senza auth)', async () => {
      const { status } = await fetchUrl('/api/eer/200101');
      assert.strictEqual(status, 200);
    });
  });

  describe('7. Creazione acquisto (checkout)', () => {
    it('POST /api/purchases con sessione valida', async () => {
      const { status, body } = await fetchUrl('/api/purchases', {
        method: 'POST',
        credentials: sessionCookie || '',
        body: { eer_id: '200101' },
      });
      assert.strictEqual(status, 200, `Checkout fallito: ${status} - ${JSON.stringify(body)}`);
      assert.ok(body.success || body.purchase || body.session_id);
    });
  });

  describe('8. Visualizzazione dashboard utente', () => {
    it('GET /api/me/purchases con sessione valida', async () => {
      const { status, body } = await fetchUrl('/api/me/purchases', { credentials: sessionCookie || '' });
      assert.strictEqual(status, 200);
      assert.ok(body.success || body.purchases);
    });
  });

  describe('9. Recent searches', () => {
    it('POST /api/searches — inserimento', async () => {
      const { status } = await fetchUrl('/api/searches', {
        method: 'POST',
        credentials: sessionCookie || '',
        body: { query: 'test search query' },
      });
      assert.strictEqual(status, 200);
    });

    it('GET /api/searches — recupero', async () => {
      const { status, body } = await fetchUrl('/api/searches', { credentials: sessionCookie || '' });
      assert.strictEqual(status, 200);
      assert.ok(body.success || body.searches);
    });

    it('DELETE /api/searches — cancellazione', async () => {
      const { status } = await fetchUrl('/api/searches', { method: 'DELETE', credentials: sessionCookie || '' });
      assert.strictEqual(status, 200);
    });
  });

  describe('10. Export dati account (GDPR)', () => {
    it('GET /api/me/export con sessione valida', async () => {
      const { status, body } = await fetchUrl('/api/me/export', { credentials: sessionCookie || '' });
      assert.strictEqual(status, 200);
      assert.ok(body.success);
      assert.ok(body.data);
    });
  });

  describe('11. Logout', () => {
    it('POST /api/auth/logout revoca sessione', async () => {
      const { status } = await fetchUrl('/api/auth/logout', { method: 'POST', credentials: sessionCookie || '' });
      assert.strictEqual(status, 200);
      sessionCookie = null;
    });
  });
});
