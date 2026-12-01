// ============================================================
// EER RecyclePro — API / Integration Tests (Step 12.2)
// Test essenziali su API pubbliche e protette
// ============================================================

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import https from 'https';
import http from 'http';

const BASE_URL = 'http://localhost:3000';

function fetchUrl(path: string, options: { method?: string; body?: any; credentials?: string } = {}): Promise<{ status: number; body: any; headers: any }> {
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
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        let parsed;
        try { parsed = JSON.parse(body); } catch { parsed = body; }
        resolve({ status: res.statusCode || 0, body: parsed, headers: res.headers });
      });
    });
    req.on('error', reject);
    if (options.body) req.write(JSON.stringify(options.body));
    req.end();
  });
}

describe('🔌 API Tests', () => {
  describe('GET /api/eer', () => {
    it('risponde 200 con array', async () => {
      const { status, body } = await fetchUrl('/api/eer');
      assert.strictEqual(status, 200);
      assert.ok(Array.isArray(body.data), 'body.data deve essere un array');
    });
  });

  describe('GET /api/eer/:codice', () => {
    it('ritorna dettagli EER', async () => {
      const { status, body } = await fetchUrl('/api/eer/12%2001%2012');
      assert.strictEqual(status, 200);
      assert.ok(body.data, 'body.data deve esistere');
    });
  });

  describe('GET /api/companies', () => {
    it('risponde 200 con array', async () => {
      const { status, body } = await fetchUrl('/api/companies');
      assert.strictEqual(status, 200);
      assert.ok(Array.isArray(body.data), 'body.data deve essere un array');
    });
  });

  describe('GET /api/me (protetto)', () => {
    it('risponde 401 senza auth', async () => {
      const { status } = await fetchUrl('/api/me');
      assert.strictEqual(status, 401);
    });
  });

  describe('POST /api/auth/register', () => {
    it('valida email', async () => {
      const { status, body } = await fetchUrl('/api/auth/register', {
        method: 'POST',
        body: { name: 'Test', email: 'invalid', password: 'password123!' },
      });
      assert.strictEqual(status, 400);
    });

    it('valida password minima', async () => {
      const { status } = await fetchUrl('/api/auth/register', {
        method: 'POST',
        body: { name: 'Test', email: 'test@example.com', password: '123' },
      });
      assert.strictEqual(status, 400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('risponde 401 con credenziali errate', async () => {
      const { status } = await fetchUrl('/api/auth/login', {
        method: 'POST',
        body: { email: 'nonexistent@example.com', password: 'wrong' },
      });
      assert.strictEqual(status, 401);
    });
  });

  describe('GET /api/monitoring/stats', () => {
    it('risponde 401 senza auth', async () => {
      const { status } = await fetchUrl('/api/monitoring/stats');
      assert.strictEqual(status, 401);
    });
  });

  describe('GET /api/admin/analytics/billing-summary', () => {
    it('risponde 401 senza auth', async () => {
      const { status } = await fetchUrl('/api/admin/analytics/billing-summary');
      assert.strictEqual(status, 401);
    });
  });
});
