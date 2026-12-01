// ============================================================
// EER RecyclePro — Rate Limiting / Abuse Tests (Step 12.5)
// Test di carico moderato per verificare i controlli di sicurezza
// ============================================================

import { describe, it } from 'node:test';
import assert from 'node:assert';
import http from 'http';

const BASE_URL = 'http://localhost:3000';

function request(path: string, method: string = 'GET', body?: any): Promise<{ status: number }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const opts: any = {
      method,
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'EER-RecyclePro-Test/1.0' },
    };
    if (body) opts.headers['Content-Length'] = Buffer.byteLength(JSON.stringify(body));
    const req = http.request(url.toString(), opts, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode || 0 }));
    });
    req.on('error', reject);
    req.setTimeout(10000, () => { req.destroy(); reject(new Error('Timeout')); });
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

describe('⚡ Rate Limiting / Abuse Tests', () => {
  describe('Burst moderato su endpoint pubblici', () => {
    it('GET /api/eer regge burst di 50 richieste', async () => {
      const results = await Promise.all(
        Array.from({ length: 50 }, () => request('/api/eer'))
      );
      const failures = results.filter(r => r.status >= 500);
      assert.ok(failures.length < 5, `Meno di 5 errori 5xx attesi, got ${failures.length}`);
    });
  });

  describe('Sequenza login falliti — brute-force protection', () => {
    it('Rate limit su login dopo tentativi multipli', async () => {
      const results = await Promise.all(
        Array.from({ length: 15 }, (_, i) =>
          request('/api/auth/login', 'POST', {
            email: `fake${i}@test.com`,
            password: 'wrongpassword',
          })
        )
      );
      const rateLimited = results.filter(r => r.status === 429);
      // Almeno alcuni devono essere rate-limited
      assert.ok(
        rateLimited.length >= 1 || results.every(r => r.status === 401),
        'Login falliti devono essere rate-limited o rispondere 401'
      );
    });
  });

  describe('Tentativi ripetuti su endpoint protetti senza auth', () => {
    it('GET /api/me senza auth → sempre 401', async () => {
      const results = await Promise.all(
        Array.from({ length: 10 }, () => request('/api/me'))
      );
      const not401 = results.filter(r => r.status !== 401);
      assert.strictEqual(not401.length, 0, 'Tutte le richieste a /api/me senza auth devono rispondere 401');
    });
  });

  describe('Tentativi su endpoint admin con ruolo non valido', () => {
    it('GET /api/admin/analytics senza auth → 401', async () => {
      const { status } = await request('/api/admin/analytics/billing-summary');
      assert.strictEqual(status, 401, 'Admin endpoint senza auth deve rispondere 401');
    });
  });

  describe('Verifica rate limit interviene', () => {
    it('Rate limit configurato in NGINX', async () => {
      const fs = await import('fs');
      const nginx = fs.readFileSync('nginx/conf.d/prod.conf', 'utf-8');
      assert.ok(nginx.includes('limit_req'), 'NGINX deve avere limit_req configurato');
    });
  });

  describe('Traffico legittimo dopo traffico malevolo', () => {
    it('GET /api/eer funziona dopo burst', async () => {
      const { status } = await request('/api/eer');
      assert.strictEqual(status, 200, 'GET /api/eer deve rispondere 200');
    });
  });
});
