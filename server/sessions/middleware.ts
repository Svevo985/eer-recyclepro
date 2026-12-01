// ============================================================
// EER RecyclePro — Session Middleware
// Cookie-based session management (HttpOnly, Secure, SameSite)
// ============================================================

import { randomBytes, timingSafeEqual } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { SessionConfig, SessionData } from './manager';
import { generateSessionToken, getCookieOptions } from './manager';

// ============================================================
// Request extension for session data
// ============================================================
declare global {
  namespace Express {
    interface Request {
      sessionUserId?: string;
      sessionId?: string;
      session?: SessionData;
    }
  }
}

// ============================================================
// Session middleware — parses cookie, validates session, extends expiry
// ============================================================
export function sessionMiddleware(config: SessionConfig) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const sessionId = req.cookies?.[config.cookieName];
    console.log(`[SessionMiddleware] cookieName=${config.cookieName} sessionId=${sessionId} len=${sessionId?.length}`);
    if (!sessionId || (sessionId.length !== 96 && sessionId.length !== 64)) {
      console.log(`[SessionMiddleware] sessionId non valido o mancante`);
      return next(); // No session → guest
    }

    const session = await config.store.get(sessionId);
    if (!session) {
      console.log(`[SessionMiddleware] Sessione non trovata in DB per id=${sessionId}`);
      clearSessionCookie(req, res, config);
      return next();
    }
    if (!config.store.isValid(session)) {
      console.log(`[SessionMiddleware] Sessione scaduta: expiresAt=${session.expiresAt} now=${new Date()}`);
      clearSessionCookie(req, res, config);
      return next();
    }

    // NOTE: IP check disabled - Docker containers change IPs between requests
    // (e.g., frontend container 172.28.0.30 vs gateway 172.28.0.1)
    // In production with proper proxy/SSL, consider re-enabling or using session fingerprinting
    const reqIp = getRealIp(req);
    console.log(`[SessionMiddleware] reqIp=${reqIp}`);

    // Extend session expiry (rotation)
    session.expiresAt = new Date(Date.now() + config.maxAgeMs);
    session.updatedAt = new Date();
    await config.store.update(sessionId, session);

    // Attach to request
    req.sessionUserId = session.userId;
    req.sessionId = sessionId;
    req.session = session;
    console.log(`[SessionMiddleware] Sessione valida! sessionUserId=${session.userId}`);

    next();
  };
}

// ============================================================
// Create session — login endpoint calls this
// ============================================================
export async function createSession(
  req: Request,
  res: Response,
  config: SessionConfig,
  userId: string
): Promise<string> {
  const now = new Date();

  const sessionData: SessionData = {
    userId,
    ip: getRealIp(req),
    userAgent: req.get('User-Agent') || '',
    expiresAt: new Date(Date.now() + config.maxAgeMs),
    createdAt: now,
    updatedAt: now,
  };

  const sessionId = await config.store.create(sessionData);

  // Set cookie
  const cookieOptions = {
    ...getCookieOptions(config),
    httpOnly: true,
    maxAge: config.maxAgeMs,
    path: '/',
  };

  res.cookie(config.cookieName, sessionId, cookieOptions);

  return sessionId;
}

// ============================================================
// Destroy session — logout endpoint calls this
// ============================================================
export async function destroySession(
  req: Request,
  res: Response,
  config: SessionConfig
): Promise<void> {
  const sessionId = req.cookies?.[config.cookieName];
  if (sessionId) {
    await config.store.revoke(sessionId);
  }
  clearSessionCookie(req, res, config);
}

// ============================================================
// Destroy all sessions for a user (except current)
// ============================================================
export async function destroyAllSessions(
  req: Request,
  res: Response,
  config: SessionConfig,
  userId: string
): Promise<number> {
  const count = await config.store.revokeAll(userId, req.cookies?.[config.cookieName]);
  return count;
}

// ============================================================
// Helper: get real IP (respects NGINX X-Forwarded-For)
// ============================================================
function getRealIp(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return (forwarded as string).split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || null;
}

// ============================================================
// Helper: clear session cookie
// ============================================================
function clearSessionCookie(req: Request, res: Response, config: SessionConfig): void {
  res.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite as any,
    path: '/',
  });
}

// ============================================================
// Auth check middleware — requires valid session
// ============================================================
export function requireSession(config: SessionConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.sessionUserId) {
      return res.status(401).json({ success: false, error: 'Autenticazione richiesta' });
    }
    next();
  };
}
