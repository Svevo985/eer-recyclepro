// ============================================================
// Monitoring Module — Traffic analysis, performance alerts, Resend notifications
// ============================================================

import { randomUUID } from 'crypto';
import { sendMonitoringAlert, getResendClient, ALERT_RECIPIENT, RESEND_FROM, RESEND_API_KEY } from './email.js';

// ============================================================
// Configuration from environment
// ============================================================

const MONITORING_ENABLED = process.env.MONITORING_ENABLED === 'true';
const MONITORING_ALERT_THRESHOLD_RPM = parseInt(process.env.MONITORING_ALERT_THRESHOLD_RPM || '60');
const MONITORING_CHECK_INTERVAL_MS = parseInt(process.env.MONITORING_CHECK_INTERVAL_MS || '30000');
const MONITORING_MAX_AVG_RESPONSE_MS = parseInt(process.env.MONITORING_MAX_AVG_RESPONSE_MS || '500');
const MONITORING_SUSPICIOUS_IP_THRESHOLD = parseInt(process.env.MONITORING_SUSPICIOUS_IP_THRESHOLD || '50');

// ============================================================
// Traffic tracking state
// ============================================================

interface AlertHistory {
  type: string;
  triggeredAt: number;
  lastTriggered: number;
  cooldownMs: number;
}

// Sliding window: track last 60 seconds of requests
let windowStart = Date.now();
let windowRequests = 0;
let windowErrors = 0;
let windowResponseTimes: number[] = [];
let ipRequestCounts = new Map<string, number>();

// Alert cooldown tracking
const alertHistory = new Map<string, AlertHistory>();

// ============================================================
// Email notification functions — delegated to ./email module
// ============================================================

// Legacy wrappers for backward compatibility
async function sendAlert(subject: string, body: string): Promise<boolean> {
  const { sendMonitoringAlert } = await import('./email.js');
  return sendMonitoringAlert(subject, body, 'info');
}

async function sendSuccessEmail(subject: string, body: string): Promise<boolean> {
  const { sendMonitoringAlert } = await import('./email.js');
  return sendMonitoringAlert(subject, body, 'info');
}

/**
 * Check if an alert of this type should be triggered (cooldown-based dedup)
 */
function shouldTriggerAlert(type: string): boolean {
  if (!MONITORING_ENABLED) return false;

  const now = Date.now();
  const cooldownMs = 300000; // 5 minutes cooldown per alert type

  const existing = alertHistory.get(type);
  if (existing && now - existing.lastTriggered < cooldownMs) {
    return false;
  }

  alertHistory.set(type, {
    type,
    triggeredAt: now,
    lastTriggered: now,
    cooldownMs,
  });
  return true;
}

// ============================================================
// Monitoring check — runs periodically
// ============================================================

function performMonitoringCheck(): void {
  if (!MONITORING_ENABLED) return;

  const now = Date.now();
  const elapsed = now - windowStart;

  // If window has passed 60s, reset
  if (elapsed >= 60000) {
    const rpm = Math.round((windowRequests / elapsed) * 60000);
    const avgMs = windowResponseTimes.length > 0
      ? Math.round(windowResponseTimes.reduce((a, b) => a + b, 0) / windowResponseTimes.length)
      : 0;

    // Check high traffic
    if (rpm >= MONITORING_ALERT_THRESHOLD_RPM && shouldTriggerAlert('high_traffic')) {
      const highTrafficBody = [
        `🚨 **ALERTA TRAFFICO ALTO RILEVATO**`,
        ``,
        `• **Richieste negli ultimi 60s:** ${windowRequests}`,
        `• **RPM (richieste/min):** ~${rpm}`,
        `• **Soglia di allerta:** ${MONITORING_ALERT_THRESHOLD_RPM} RPM`,
        `• **Tempo di risposta medio:** ${avgMs}ms`,
        `• **Errori nel periodo:** ${windowErrors}`,
        ``,
        `**IP più attivi:**`,
        ...Array.from(ipRequestCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([ip, count]) => `  • ${ip}: ${count} richieste`),
        ``,
        `**Azione raccomandata:**`,
        `• Verificare che non si tratti di un attacco DDoS`,
        `• Controllare il rate limiting`,
        `• Valutare scaling orizzontale se il traffico è legittimo`,
      ].join('\n');

      sendAlert(
        `🚨 Traffico Alto: ${rpm} RPM`,
        highTrafficBody,
      );
    }

    // Check slow responses
    if (avgMs >= MONITORING_MAX_AVG_RESPONSE_MS && shouldTriggerAlert('slow_response')) {
      const slowResponseBody = [
        `⏱️ **PERFORMANCE DEGRADATE — Tempo di risposta alto**`,
        ``,
        `• **Tempo medio di risposta:** ${avgMs}ms`,
        `• **Soglia di allerta:** ${MONITORING_MAX_AVG_RESPONSE_MS}ms`,
        `• **Richieste nel periodo:** ${windowRequests}`,
        `• **Errori:** ${windowErrors}`,
        ``,
        `**Possibili cause:**`,
        `• Database SQLite sotto carico (WAL mode attivo)`,
        `• Troppe connessioni simultanee`,
        `• Query non ottimizzate`,
        ``,
        `**Raccomandazioni:**`,
        `• Migrare a PostgreSQL per carichi elevati`,
        `• Aggiungere Redis per caching`,
        `• Ottimizzare le query SQL`,
      ].join('\n');

      sendAlert(
        `⏱️ Performance Degradate: ${avgMs}ms avg`,
        slowResponseBody,
      );
    }

    // Check error rate
    if (windowRequests > 10 && (windowErrors / windowRequests) > 0.3 && shouldTriggerAlert('high_error_rate')) {
      const errorRate = Math.round((windowErrors / windowRequests) * 100);
      const errorRateBody = [
        `⚠️ **ALTO TASSO DI ERRORI RILEVATO**`,
        ``,
        `• **Tasso errori:** ${errorRate}% (${windowErrors}/${windowRequests} richieste)`,
        `• **Richieste totali:** ${windowRequests}`,
        `• **Errori totali:** ${windowErrors}`,
        `• **Tempo medio di risposta:** ${avgMs}ms`,
        ``,
        `**Possibili cause:**`,
        `• Endpoint non validi (404)`,
        `• Autenticazione fallita (401)`,
        `• Rate limiting attivo (429)`,
        `• Errori server (500)`,
      ].join('\n');

      sendAlert(
        `⚠️ Tasso Errori Alto: ${errorRate}%`,
        errorRateBody,
      );
    }

    // Check suspicious IPs
    for (const [ip, count] of ipRequestCounts.entries()) {
      if (count >= MONITORING_SUSPICIOUS_IP_THRESHOLD && shouldTriggerAlert(`suspicious_ip_${ip}`)) {
        const suspiciousIpBody = [
          `🔒 **IP SOSPETTO RILEVATO**`,
          ``,
          `• **Indirizzo IP:** ${ip}`,
          `• **Richieste nel periodo:** ${count}`,
          `• **Soglia:** ${MONITORING_SUSPICIOUS_IP_THRESHOLD} richieste`,
          `• **Percentuale del traffico:** ${windowRequests > 0 ? Math.round((count / windowRequests) * 100) : 0}%`,
          ``,
          `**Azioni raccomandate:**`,
          `• Verificare se l'IP è legittimo`,
          `• Considerare il blocco se è un attacco`,
          `• Controllare i log di audit per attività sospette`,
        ].join('\n');

        sendAlert(
          `🔒 IP Sospetto: ${ip}`,
          suspiciousIpBody,
        );
      }
    }

    // Reset window
    windowStart = now;
    windowRequests = 0;
    windowErrors = 0;
    windowResponseTimes = [];
    ipRequestCounts = new Map<string, number>();
  }
}

// ============================================================
// Express middleware for request tracking
// ============================================================

function monitoringMiddleware(req: any, res: any, next: any) {
  if (!MONITORING_ENABLED) return next();

  const start = Date.now();
  const ip = getClientIp(req);

  // Track IP
  const currentCount = ipRequestCounts.get(ip) || 0;
  ipRequestCounts.set(ip, currentCount + 1);

  // Intercept res.end to capture response time
  const originalEnd = res.end;
  res.end = function (...args: any[]) {
    const duration = Date.now() - start;
    windowRequests++;

    if (res.statusCode >= 400) {
      windowErrors++;
    }

    windowResponseTimes.push(duration);

    // Keep only last 100 response times
    if (windowResponseTimes.length > 100) {
      windowResponseTimes = windowResponseTimes.slice(-100);
    }

    originalEnd.apply(res, args);
  };

  next();
}

function getClientIp(req: any): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return (forwarded as string).split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

// ============================================================
// Monitoring stats endpoint (for Swagger UI testing)
// ============================================================

function getMonitoringStats(): any {
  const now = Date.now();
  const elapsed = now - windowStart;
  const rpm = elapsed > 0 ? Math.round((windowRequests / elapsed) * 60000) : 0;
  const avgMs = windowResponseTimes.length > 0
    ? Math.round(windowResponseTimes.reduce((a, b) => a + b, 0) / windowResponseTimes.length)
    : 0;

  return {
    enabled: MONITORING_ENABLED,
    window: {
      start: new Date(windowStart).toISOString(),
      elapsed_seconds: Math.round(elapsed / 1000),
    },
    metrics: {
      requests_in_window: windowRequests,
      errors_in_window: windowErrors,
      rpm: rpm,
      avg_response_ms: avgMs,
      error_rate_percent: windowRequests > 0 ? Math.round((windowErrors / windowRequests) * 100) : 0,
    },
    top_ips: Array.from(ipRequestCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([ip, count]) => ({ ip, requests: count })),
    thresholds: {
      alert_rpm: MONITORING_ALERT_THRESHOLD_RPM,
      max_avg_response_ms: MONITORING_MAX_AVG_RESPONSE_MS,
      suspicious_ip_threshold: MONITORING_SUSPICIOUS_IP_THRESHOLD,
    },
    email: {
      provider: 'resend',
      configured: !!getResendClient(),
      recipient: ALERT_RECIPIENT,
      from: RESEND_FROM,
    },
    uptime_seconds: Math.round(process.uptime()),
  };
}

// ============================================================
// Initialize monitoring
// ============================================================

function initMonitoring(app: any): void {
  // Add monitoring middleware — mounted on app so it runs for every request
  app.use(monitoringMiddleware);

  // Periodic check
  const checkInterval = setInterval(() => {
    performMonitoringCheck();
  }, MONITORING_CHECK_INTERVAL_MS);

  // Don't prevent shutdown
  if (checkInterval.unref) {
    checkInterval.unref();
  }

  // NOTE: /api/monitoring/* routes are defined in server/routes.ts under requireSession middleware.
  // They must NOT be registered here (before sessionMiddleware) or they bypass auth.

  console.log(`📊 Monitoring ${MONITORING_ENABLED ? 'enabled' : 'disabled'} — check every ${MONITORING_CHECK_INTERVAL_MS / 1000}s`);
  if (MONITORING_ENABLED) {
    console.log(`   🚨 Traffic alert threshold: ${MONITORING_ALERT_THRESHOLD_RPM} RPM`);
    console.log(`   ⏱️  Slow response threshold: ${MONITORING_MAX_AVG_RESPONSE_MS}ms`);
    console.log(`   🔒 Suspicious IP threshold: ${MONITORING_SUSPICIOUS_IP_THRESHOLD} req/window`);
    console.log(`   📧 Email provider: ${getResendClient() ? 'Resend ✅' : 'Resend (disabled — set RESEND_API_KEY)'}`);
    console.log(`   📧 Alert recipient: ${ALERT_RECIPIENT}`);
  }
}

export {
  MONITORING_ENABLED,
  MONITORING_ALERT_THRESHOLD_RPM,
  MONITORING_MAX_AVG_RESPONSE_MS,
  MONITORING_SUSPICIOUS_IP_THRESHOLD,
  MONITORING_CHECK_INTERVAL_MS,
  sendAlert,
  sendSuccessEmail,
  shouldTriggerAlert,
  getMonitoringStats,
  performMonitoringCheck,
  monitoringMiddleware,
  getClientIp,
  initMonitoring,
  ALERT_RECIPIENT,
  RESEND_API_KEY,
  RESEND_FROM,
};
