// ============================================================
// EER RecyclePro — Smoke Test (Step 12.1)
// Test rapidissimi che bloccano la pipeline se la build non è utilizzabile
// ============================================================

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import https from 'https';
import http from 'http';

const BASE_URL_DEV = 'http://localhost:3000';
const BASE_URL_PROD = 'https://example.com';

function fetchUrl(path: string, baseUrl: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const client = url.protocol === 'https:' ? https : http;
    const req = client.get(url.toString(), { headers: { 'User-Agent': 'EER-RecyclePro-Test/1.0' } }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode || 0, body }));
    });
    req.on('error', reject);
    req.setTimeout(5000, () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

describe('🔥 Smoke Tests', () => {
  it('1. Homepage / frontend raggiungibile (dev: dist/index.html)', async () => {
    // In CI, il frontend viene servito da NGINX. Qui verifichiamo che dist/ esista.
    const fs = await import('fs');
    assert.ok(fs.existsSync('dist/index.html'), 'dist/index.html deve esistere');
  });

  it('2. GET /api/health risponde correttamente', async () => {
    const { status, body } = await fetchUrl('/api/health', BASE_URL_DEV);
    assert.strictEqual(status, 200, `Health check dovrebbe rispondere 200, got ${status}`);
    const data = JSON.parse(body);
    assert.strictEqual(data.status, 'ok');
  });

  it('3. Endpoint pubblico chiave risponde 200', async () => {
    const { status } = await fetchUrl('/api/eer', BASE_URL_DEV);
    assert.strictEqual(status, 200, `GET /api/eer dovrebbe rispondere 200, got ${status}`);
  });

  it('4. Endpoint protetto risponde 401 senza sessione', async () => {
    const { status } = await fetchUrl('/api/me', BASE_URL_DEV);
    assert.strictEqual(status, 401, `GET /api/me dovrebbe rispondere 401 senza auth, got ${status}`);
  });

  it('5. Swagger non esposto in produzione (verifica codice)', async () => {
    const fs = await import('fs');
    const serverIndex = fs.readFileSync('server/index.ts', 'utf-8');
    // Swagger deve essere condizionale su isDev
    assert.ok(
      serverIndex.includes('if (isDev)') || serverIndex.includes('if (!isProduction)'),
      'Swagger deve essere condizionale su NODE_ENV'
    );
  });

  it('6. Endpoint test/debug non esposti in produzione (verifica codice)', async () => {
    const fs = await import('fs');
    const routes = fs.readFileSync('server/routes.ts', 'utf-8');
    // Test endpoints devono essere dentro un blocco !isProduction
    assert.ok(
      routes.includes('if (!isProduction)') || routes.includes('if (!isProduction)'),
      'Test endpoints devono essere condizionali su isProduction'
    );
  });
});
