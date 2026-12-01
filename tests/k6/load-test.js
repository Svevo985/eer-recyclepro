// ============================================================
// EER RecyclePro — k6 Load Test (Step 12.5)
// Load test avanzato per verificare prestazioni e stabilità
// ============================================================

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// --- Parametri del test ---
const BASE_URL = __ENV.K6_BASE_URL || 'http://localhost:3000';

// --- Metriche personalizzate ---
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');

// --- Configurazione VU e durata ---
export const options = {
  scenarios: {
    // Scenario 1: Carico graduale (ramp-up)
    ramp_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 10 },   // 0→10 VU in 30s
        { duration: '1m', target: 10 },    // mantieni 10 VU per 1m
        { duration: '30s', target: 50 },   // 10→50 VU in 30s
        { duration: '2m', target: 50 },    // mantieni 50 VU per 2m
        { duration: '30s', target: 100 },  // 50→100 VU in 30s
        { duration: '1m', target: 100 },   // mantieni 100 VU per 1m
        { duration: '30s', target: 0 },    // 100→0 VU in 30s (ramp-down)
      ],
      startTime: '0s',
    },
    // Scenario 2: Picco improvviso (spike)
    spike_load: {
      executor: 'constant-vus',
      vus: 50,
      duration: '30s',
      startTime: '5m',  // parte dopo il ramp_load
    },
  },

  thresholds: {
    // Latenza: il 95° percentile deve essere < 5s
    'http_req_duration{p(95)}': ['lt<5000'],
    // Error rate deve essere < 5%
    'errors': ['rate<0.05'],
    // Tutti i check devono passare al 95%+
    'checks': ['rate>0.95'],
  },
};

// --- Funzioni di aiuto ---
function httpGet(path, tag) {
  return http.get(`${BASE_URL}${path}`, {
    tags: { name: tag },
    timeout: 10000,
  });
}

function httpPost(path, body, tag) {
  return http.post(`${BASE_URL}${path}`, JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: tag },
    timeout: 10000,
  });
}

// --- Test principale ---
export default function (data) {
  // Simulazione traffico misto reale
  const payloads = [
    { path: '/api/eer', method: 'get', weight: 40, tag: 'public_eer' },
    { path: '/api/eer/200101', method: 'get', weight: 20, tag: 'public_eer_detail' },
    { path: '/api/companies', method: 'get', weight: 15, tag: 'public_companies' },
    { path: '/api/auth/login', method: 'post', weight: 10, tag: 'login', body: { email: 'test@test.com', password: 'password123!' } },
    { path: '/api/auth/register', method: 'post', weight: 5, tag: 'register', body: { name: 'Test', email: 'test@test.com', password: 'password123!' } },
    { path: '/api/health', method: 'get', weight: 10, tag: 'health' },
  ];

  // Seleziona payload in base al carico corrente
  const vu = __VU;
  const payload = payloads[vu % payloads.length];

  let res;
  if (payload.method === 'get') {
    res = httpGet(payload.path, payload.tag);
  } else {
    res = httpPost(payload.path, payload.body, payload.tag);
  }

  // Metriche e validazioni
  apiResponseTime.add(res.timings.duration, { name: payload.tag });

  const success = check(res, {
    [`${payload.tag}: status 2xx`]: (r) => r.status >= 200 && r.status < 300,
    [`${payload.tag}: response time < 5s`]: (r) => r.timings.duration < 5000,
    [`${payload.tag}: no server error`]: (r) => r.status < 500,
  });

  errorRate.add(!success, { name: payload.tag });

  sleep(Math.random() * 0.5);
}

// --- Setup / Teardown ---
export function setup() {
  console.log(`🚀 k6 Load Test avviato su: ${BASE_URL}`);
  console.log('📊 Metriche: http_req_duration, errors, checks');
  return { startTime: Date.now() };
}

export function teardown(data) {
  const duration = Date.now() - data.startTime;
  console.log(`\n✅ k6 Load Test completato in ${Math.round(duration / 1000)}s`);
}
