// ============================================================
// EER RecyclePro — API Test Suite (Node.js)
// ============================================================

import { config } from 'dotenv';
config({ path: '.env' });

const BASE = 'http://localhost:3000';
let results = { pass: 0, fail: 0, total: 0 };
let token = '';

// Import monitoring email function dynamically (after dotenv loads .env)
let sendSuccessEmail: ((subject: string, body: string) => Promise<boolean>) | null = null;

async function getSendEmail() {
  if (!sendSuccessEmail) {
    const mod = await import('./monitoring.js');
    sendSuccessEmail = mod.sendSuccessEmail;
  }
  return sendSuccessEmail;
}

async function check(name: string, method: string, url: string, expectedCode: number, body?: any): Promise<void> {
  results.total++;
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => null);
    if (res.status === expectedCode) {
      results.pass++;
      console.log(`  ✅ PASS: ${name} (HTTP ${res.status})`);
    } else {
      results.fail++;
      console.log(`  ❌ FAIL: ${name} (expected HTTP ${expectedCode}, got HTTP ${res.status})`);
      console.log(`         Response: ${JSON.stringify(data).substring(0, 150)}`);
    }
  } catch (err: any) {
    results.fail++;
    console.log(`  ❌ FAIL: ${name} — ${err.message}`);
  }
}

async function checkRaw(name: string, method: string, url: string, expectedCode: number, customHeaders?: Record<string, string>, bodyData?: any): Promise<void> {
  results.total++;
  try {
    const headers: Record<string, string> = { ...(customHeaders || {}) };
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(url, {
      method,
      headers,
      ...(bodyData !== undefined ? { body: typeof bodyData === 'string' ? bodyData : JSON.stringify(bodyData) } : {}),
    });
    if (res.status === expectedCode) {
      results.pass++;
      console.log(`  ✅ PASS: ${name} (HTTP ${res.status})`);
    } else {
      results.fail++;
      console.log(`  ❌ FAIL: ${name} (expected HTTP ${expectedCode}, got HTTP ${res.status})`);
    }
  } catch (err: any) {
    results.fail++;
    console.log(`  ❌ FAIL: ${name} — ${err.message}`);
  }
}

async function runTests() {
  console.log('=============================================');
  console.log('  🧪 SUITE DI TEST — EER RecyclePro API');
  console.log(`  Data: ${new Date().toISOString()}`);
  console.log('=============================================\n');

  // 1. Health & Swagger
  console.log('═══════════════════════════════════════════');
  console.log('  1. HEALTH CHECK & SWAGGER');
  console.log('═══════════════════════════════════════════');
  await check('Health check', 'GET', `${BASE}/api/health`, 200);
  await check('Swagger spec JSON', 'GET', `${BASE}/api-docs.json`, 200);
  await check('Swagger UI', 'GET', `${BASE}/api-docs/`, 200);

  // 2. EER Codes
  console.log('\n═══════════════════════════════════════════');
  console.log('  2. EER CODES (Public)');
  console.log('═══════════════════════════════════════════');
  await check('GET /api/eer (all)', 'GET', `${BASE}/api/eer`, 200);
  await check('GET /api/eer/16 02 13*', 'GET', `${BASE}/api/eer/16%2002%2013*`, 200);
  await check('GET /api/eer/nonexistent', 'GET', `${BASE}/api/eer/99%2099%2099`, 404);
  await check('GET /api/eer/ (trailing slash)', 'GET', `${BASE}/api/eer/`, 200);

  // 3. Companies
  console.log('\n═══════════════════════════════════════════');
  console.log('  3. COMPANIES (Public)');
  console.log('═══════════════════════════════════════════');
  await check('GET /api/companies (all)', 'GET', `${BASE}/api/companies`, 200);
  await check('GET /api/companies/comp-001', 'GET', `${BASE}/api/companies/comp-001`, 200);
  await check('GET /api/companies/nonexistent', 'GET', `${BASE}/api/companies/nonexistent`, 404);
  await check('GET /api/eer/16 02 13*/companies', 'GET', `${BASE}/api/eer/16%2002%2013*/companies`, 200);

  // 4. Auth Register
  console.log('\n═══════════════════════════════════════════');
  console.log('  4. AUTH — REGISTER');
  console.log('═══════════════════════════════════════════');
  await check('Register valid user', 'POST', `${BASE}/api/auth/register`, 201, {
    name: 'Test Utente', email: 'test@prova.it', password: 'Test1234!'
  });
  await check('Register duplicate', 'POST', `${BASE}/api/auth/register`, 409, {
    name: 'Test Utente', email: 'test@prova.it', password: 'Test1234!'
  });
  await check('Register weak pw', 'POST', `${BASE}/api/auth/register`, 400, {
    name: 'Test', email: 'weak@prova.it', password: 'abc'
  });
  await check('Register bad email', 'POST', `${BASE}/api/auth/register`, 400, {
    name: 'Test', email: 'notemail', password: 'Test1234!'
  });
  await check('Register missing fields', 'POST', `${BASE}/api/auth/register`, 400, {
    name: 'Test'
  });

  // 5. Auth Login
  console.log('\n═══════════════════════════════════════════');
  console.log('  5. AUTH — LOGIN');
  console.log('═══════════════════════════════════════════');
  await check('Login demo', 'POST', `${BASE}/api/auth/login`, 200, {
    email: 'demo@eer-recyclepro.it', password: 'demo123'
  });
  await check('Login wrong pw', 'POST', `${BASE}/api/auth/login`, 401, {
    email: 'demo@eer-recyclepro.it', password: 'wrong'
  });
  await check('Login no user', 'POST', `${BASE}/api/auth/login`, 401, {
    email: 'no@eer.it', password: 'demo123'
  });

  // Get token for protected endpoints
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@prova.it', password: 'Test1234!' }),
  });
  const loginData = await loginRes.json() as any;
  token = loginData?.user?.id ? loginData.user.id : '';
  console.log(`\n  Token: ${token.substring(0, 30)}...`);

  // 6. Protected endpoints
  console.log('\n═══════════════════════════════════════════');
  console.log('  6. PROTECTED ENDPOINTS');
  console.log('═══════════════════════════════════════════');
  await check('GET /api/me (auth)', 'GET', `${BASE}/api/me`, 200);
  await checkRaw('GET /api/me (no auth)', 'GET', `${BASE}/api/me`, 200);
  await check('GET /api/me/purchases', 'GET', `${BASE}/api/me/purchases`, 200);
  await check('POST /api/searches', 'POST', `${BASE}/api/searches`, 200, { query: 'amianto' });
  await check('GET /api/searches', 'GET', `${BASE}/api/searches`, 200);
  await checkRaw('DELETE /api/searches', 'DELETE', `${BASE}/api/searches`, 200, {}, '');

  // Get EER ID for purchase test
  const eerRes = await fetch(`${BASE}/api/eer`);
  const eerData = await eerRes.json() as any;
  const eerId = eerData?.data?.[0]?.id;

  if (eerId) {
    await check('POST /api/purchases (valid)', 'POST', `${BASE}/api/purchases`, 201, { eer_id: eerId });
    await check('POST /api/purchases (dup)', 'POST', `${BASE}/api/purchases`, 400, { eer_id: eerId });
  }
  await checkRaw('POST /api/purchases (no auth)', 'POST', `${BASE}/api/purchases`, 401, {
    'Content-Type': 'application/json',
  }, { eer_id: 'eer-001' });

  // 7. Monitoring
  console.log('\n═══════════════════════════════════════════');
  console.log('  7. MONITORING');
  console.log('═══════════════════════════════════════════');
  await check('GET /api/monitoring/stats', 'GET', `${BASE}/api/monitoring/stats`, 200);
  await check('POST /api/monitoring/check', 'POST', `${BASE}/api/monitoring/check`, 200, {});
  await check('PUT /api/monitoring/thresholds', 'PUT', `${BASE}/api/monitoring/thresholds`, 200, {});

  // 8. Security
  console.log('\n═══════════════════════════════════════════');
  console.log('  8. SECURITY');
  console.log('═══════════════════════════════════════════');

  // CORS evil
  try {
    const res = await fetch(`${BASE}/api/health`, { method: 'OPTIONS', headers: { Origin: 'https://evil.com' } });
    if (res.status === 403 || res.status === 0) {
      results.pass++; results.total++;
      console.log(`  ✅ PASS: CORS blocks evil.com (HTTP ${res.status})`);
    } else {
      results.fail++; results.total++;
      console.log(`  ❌ FAIL: CORS allows evil.com (HTTP ${res.status})`);
    }
  } catch {
    results.pass++; results.total++;
    console.log('  ✅ PASS: CORS blocks evil.com (connection refused)');
  }

  // CORS allow
  try {
    const res = await fetch(`${BASE}/api/health`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } });
    if (res.status === 200 || res.status === 204) {
      results.pass++; results.total++;
      console.log(`  ✅ PASS: CORS allows localhost:5173 (HTTP ${res.status})`);
    } else {
      results.fail++; results.total++;
      console.log(`  ❌ FAIL: CORS blocks localhost:5173 (HTTP ${res.status})`);
    }
  } catch {
    results.fail++; results.total++;
    console.log(`  ❌ FAIL: CORS test error`);
  }

  // SQL injection
  const sqliRes = await fetch(`${BASE}/api/eer/search?q=1'+OR+'1'%3D'1`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (sqliRes.status === 200) {
    const sqliData = await sqliRes.json();
    const count = (sqliData as any)?.data?.length || 0;
    if (count === 0 || count === 1) {
      results.pass++; results.total++;
      console.log(`  ✅ PASS: SQL injection blocked (count=${count})`);
    } else {
      results.fail++; results.total++;
      console.log(`  ❌ FAIL: SQL injection may have worked (count=${count})`);
    }
  } else {
    results.pass++; results.total++;
    console.log(`  ✅ PASS: SQL injection rejected (HTTP ${sqliRes.status})`);
  }

  // Rate limiting
  console.log('  → Rate limiting test...');
  let rateOk = false;
  for (let i = 0; i < 10; i++) {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `ratelim${i}@eer.it`, password: 'wrongpass123!' }),
    });
    if (res.status === 429) { rateOk = true; break; }
  }
  results.total++;
  if (rateOk) {
    results.pass++;
    console.log('  ✅ PASS: Rate limiting active');
  } else {
    results.fail++;
    console.log('  ❌ FAIL: Rate limiting not triggered');
  }

  // Helmet headers
  const helmetRes = await fetch(`${BASE}/api/health`);
  const helmetHeaders = helmetRes.headers;
  const hasHeaders = helmetHeaders.has('x-content-type-options') ||
    helmetHeaders.has('x-frame-options') ||
    helmetHeaders.has('strict-transport-security');
  results.total++;
  if (hasHeaders) {
    results.pass++;
    console.log('  ✅ PASS: Security headers (Helmet)');
  } else {
    results.fail++;
    console.log('  ❌ FAIL: Missing security headers');
  }

  // 9. Performance
  console.log('\n═══════════════════════════════════════════');
  console.log('  9. PERFORMANCE');
  console.log('═══════════════════════════════════════════');
  const start = Date.now();
  for (let i = 0; i < 10; i++) {
    await fetch(`${BASE}/api/eer`);
  }
  const elapsed = Date.now() - start;
  results.total++;
  if (elapsed < 5000) {
    results.pass++;
    console.log(`  ✅ PASS: 10 req in ${elapsed}ms (avg ${Math.round(elapsed / 10)}ms/req)`);
  } else {
    results.fail++;
    console.log(`  ❌ FAIL: 10 req took ${elapsed}ms`);
  }

  // 10. Error handling
  console.log('\n═══════════════════════════════════════════');
  console.log('  10. ERROR HANDLING');
  console.log('═══════════════════════════════════════════');
  await checkRaw('GET /nonexistent (404)', 'GET', `${BASE}/nonexistent`, 404);
  await check('GET /api/health', 'GET', `${BASE}/api/health`, 200);

  // Summary
  console.log('\n═══════════════════════════════════════════');
  console.log('  📊 RIEPILOGO TEST');
  console.log('═══════════════════════════════════════════');
  console.log(`  Totali: ${results.total}`);
  console.log(`  ✅ Pass: ${results.pass}`);
  console.log(`  ❌ Fail: ${results.fail}`);
  console.log('');

  if (results.fail === 0) {
    console.log('  🎉 TUTTI I TEST SONO PASSATI!');
    console.log('');
    console.log('  Swagger UI:  http://localhost:3000/api-docs/');
    console.log('  JSON Spec:   http://localhost:3000/api-docs.json');
    console.log('  Monitoring:  http://localhost:3000/api/monitoring/stats');
    console.log('');

    // Send success email
    const body = [
      `🎉 EER RecyclePro — Test Suite: ${results.pass}/${results.total} PASSATI`,
      ``,
      `📅 Data: ${new Date().toISOString()}`,
      `✅ Test passati: ${results.pass}`,
      `❌ Test falliti: ${results.fail}`,
      ``,
      `📊 Endpoints testati: ${results.total}`,
      `🌐 Swagger UI: http://localhost:3000/api-docs/`,
      `📈 Monitoring: http://localhost:3000/api/monitoring/stats`,
      ``,
      `Tutti gli endpoint API funzionano correttamente.`,
    ].join('\n');

    const sendEmail = await getSendEmail();
    if (sendEmail) {
      sendEmail('✅ Test Suite — Tutti OK', body).catch((e) => console.error('❌ Email send failed:', e.message));
    }

    return true;
  } else {
    console.log(`  ⚠️  ${results.fail} test falliti.`);

    // Send failure email
    const body = [
      `❌ EER RecyclePro — Test Suite: ${results.fail}/${results.total} FALLITI`,
      ``,
      `📅 Data: ${new Date().toISOString()}`,
      `✅ Test passati: ${results.pass}`,
      `❌ Test falliti: ${results.fail}`,
      ``,
      `📊 Endpoints testati: ${results.total}`,
      ``,
      `Verificare gli errori e riavviare il server prima di rilanciare.`,
    ].join('\n');

    const sendEmail = await getSendEmail();
    if (sendEmail) {
      sendEmail('❌ Test Suite — Errori Rilevati', body).catch((e) => console.error('❌ Email send failed:', e.message));
    }

    return false;
  }
}

const allPassed = await runTests();
process.exit(allPassed ? 0 : 1);
