// ============================================================
// EER RecyclePro — Rate Limit Middleware (Redis-backed)
// Sostituisce il rate limiting in-memory con uno distribuito
// ============================================================

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

// ============================================================
// Configurazione
// ============================================================

const isProduction = process.env.NODE_ENV === 'production';

const RATE_LIMIT_WINDOW_MS = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'); // 15 min default
const RATE_LIMIT_MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || (isProduction ? '100' : '200'));
const AUTH_RATE_LIMIT_MAX = parseInt(process.env.AUTH_RATE_LIMIT_MAX || (isProduction ? '10' : '50'));
const REGISTER_RATE_LIMIT_MAX = parseInt(process.env.REGISTER_RATE_LIMIT_MAX || '5');
const LOGIN_RATE_LIMIT_MAX = parseInt(process.env.LOGIN_RATE_LIMIT_MAX || '10');

// ============================================================
// Helpers: Redis store fallback a memory
// ============================================================

function getRateLimitStore(): any {
  // Se Redis è configurato, usalo. Altrimenti memory store.
  if (process.env.REDIS_URL) {
    // Lazy import per evitare dipendenza obbligatoria in dev
    try {
      const RedisStore = require('rate-limit-redis');
      return new RedisStore({
        sendCommand: (...args: string[]) => {
          // Usa ioloop Redis se disponibile, altrimenti fallback
          const { createClient } = require('redis');
          const client = createClient({ url: process.env.REDIS_URL });
          return client.sendCommand(args);
        },
      });
    } catch {
      console.warn('⚠️ rate-limit-redis non disponibile, uso memory store');
    }
  }
  return undefined;
}

/**
 * KeyGenerator IPv6-safe.
 * express-rate-limit v8 richiede di chiamare ipKeyGenerator() quando
 * il custom keyGenerator legge l'IP della richiesta.
 */
function getKey(req: any): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return (forwarded as string).split(',')[0].trim();
  return ipKeyGenerator(req);
}

// ============================================================
// Global Rate Limiter — su tutto /api/*
// ============================================================

export const globalRateLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: getRateLimitStore(),
  skip: (req) => {
    // Skip per health check e localhost in dev
    if (req.path === '/api/health') return true;
    if (!isProduction && (req.ip === '127.0.0.1' || req.ip?.startsWith('::1'))) return true;
    return false;
  },
  handler: (req, res) => {
    const retryAfter = Math.ceil((getRateLimitResetTime(req) - Date.now()) / 1000);
    res.status(429).json({
      success: false,
      error: 'Troppe richieste. Riprova tra poco.',
      retryAfter: Math.max(retryAfter, 1),
    });
  },
});

// ============================================================
// Register Rate Limiter — specifico per registrazione
// ============================================================

export const registerRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: REGISTER_RATE_LIMIT_MAX, // 5 registrazioni per IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: getRateLimitStore(),
  keyGenerator: getKey,
  skip: (req: any) => {
    if (!isProduction && (req.ip === '127.0.0.1' || req.ip?.startsWith('::1'))) return true;
    return false;
  },
  handler: (req: any, res: any) => {
    const retryAfter = Math.ceil((getRateLimitResetTime(req) - Date.now()) / 1000);
    res.status(429).json({
      success: false,
      error: 'Troppe tentativi di registrazione. Riprova tra ' + Math.max(retryAfter, 1) + ' secondi.',
      retryAfter: Math.max(retryAfter, 1),
    });
  },
});

// ============================================================
// Login Rate Limiter — specifico per login
// ============================================================

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: LOGIN_RATE_LIMIT_MAX, // 10 tentativi per IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: getRateLimitStore(),
  keyGenerator: getKey,
  skip: (req: any) => {
    if (!isProduction && (req.ip === '127.0.0.1' || req.ip?.startsWith('::1'))) return true;
    return false;
  },
  handler: (req: any, res: any) => {
    const retryAfter = Math.ceil((getRateLimitResetTime(req) - Date.now()) / 1000);
    res.status(429).json({
      success: false,
      error: 'Troppi tentativi di login. Riprova tra ' + Math.max(retryAfter, 1) + ' secondi.',
      retryAfter: Math.max(retryAfter, 1),
    });
  },
});

// ============================================================
// Search Rate Limiter — per le query di ricerca EER
// ============================================================

export const searchRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: 30, // 30 ricerche al minuto per IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: getRateLimitStore(),
  keyGenerator: getKey,
  skip: (req: any) => {
    if (!isProduction && (req.ip === '127.0.0.1' || req.ip?.startsWith('::1'))) return true;
    return false;
  },
  handler: (req: any, res: any) => {
    res.status(429).json({
      success: false,
      error: 'Troppe ricerche. Riprova tra poco.',
      retryAfter: 60,
    });
  },
});

// ============================================================
// Helpers
// ============================================================

function getRateLimitResetTime(req: any): number {
  try {
    return parseInt(req.rateLimit?.resetTime || '0', 10) * 1000;
  } catch {
    return Date.now() + 60000; // fallback 1 minuto
  }
}
