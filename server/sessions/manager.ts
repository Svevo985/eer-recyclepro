// ============================================================
// EER RecyclePro — Session Manager
// Cookie-based sessions (HttpOnly, Secure, SameSite)
// Supporta PostgreSQL e SQLite come storage backend
// ============================================================

import { randomBytes, createHash } from 'crypto';

// ============================================================
// Session data structure
// ============================================================
export interface SessionData {
  userId: string;
  ip: string;
  userAgent: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================
// Session store interface — astrazione per SQLite/PostgreSQL
// ============================================================
export interface SessionStore {
  /** Crea una nuova sessione e ritorna il session ID */
  create(sessionData: SessionData): Promise<string>;

  /** Ottiene la sessione per ID */
  get(sessionId: string): Promise<SessionData | null>;

  /** Aggiorna la sessione (estende expiry) */
  update(sessionId: string, sessionData: SessionData): Promise<boolean>;

  /** Revoca una sessione */
  revoke(sessionId: string): Promise<boolean>;

  /** Revoca tutte le sessioni di un utente (tranne quella corrente) */
  revokeAll(userId: string, excludeSessionId?: string): Promise<number>;

  /** Pulisce sessioni scadute */
  cleanup(): Promise<number>;

  /** Verifica se una sessione è valida (non scaduta) */
  isValid(session: SessionData): boolean;
}

// ============================================================
// SQLite-backed session store (per sviluppo/dev)
// ============================================================
import type { DBAdapter } from '../db/index';

export class SQLiteSessionStore implements SessionStore {
  private db: DBAdapter;

  constructor(db: DBAdapter) {
    this.db = db;
    this.ensureTable();
  }

  private ensureTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        ip_address TEXT,
        user_agent TEXT,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
  }

  async create(sessionData: SessionData): Promise<string> {
    const sessionId = randomBytes(32).toString('hex');
    const now = new Date().toISOString();
    this.db.run(
      'INSERT INTO sessions (id, user_id, ip_address, user_agent, expires_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [sessionId, sessionData.userId, sessionData.ip, sessionData.userAgent, sessionData.expiresAt.toISOString(), sessionData.createdAt.toISOString(), sessionData.updatedAt.toISOString()]
    );
    return sessionId;
  }

  async get(sessionId: string): Promise<SessionData | null> {
    const row = this.db.get('SELECT * FROM sessions WHERE id = $1', [sessionId]) as any;
    if (!row) return null;
    return {
      userId: row.user_id,
      ip: row.ip_address || '',
      userAgent: row.user_agent || '',
      expiresAt: new Date(row.expires_at),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  async update(sessionId: string, sessionData: SessionData): Promise<boolean> {
    const result = await this.db.run(
      'UPDATE sessions SET ip_address = $1, user_agent = $2, expires_at = $3, updated_at = $4 WHERE id = $5',
      [sessionData.ip, sessionData.userAgent, sessionData.expiresAt.toISOString(), new Date().toISOString(), sessionId]
    );
    return result.changes > 0;
  }

  async revoke(sessionId: string): Promise<boolean> {
    const result = await this.db.run('DELETE FROM sessions WHERE id = $1', [sessionId]);
    return result.changes > 0;
  }

  async revokeAll(userId: string, excludeSessionId?: string): Promise<number> {
    let result: any;
    if (excludeSessionId) {
      result = await this.db.run('DELETE FROM sessions WHERE user_id = $1 AND id != $2', [userId, excludeSessionId]);
    } else {
      result = await this.db.run('DELETE FROM sessions WHERE user_id = $1', [userId]);
    }
    return result.changes;
  }

  async cleanup(): Promise<number> {
    const result = await this.db.run('DELETE FROM sessions WHERE expires_at <= $1', [new Date().toISOString()]);
    return result.changes;
  }

  isValid(session: SessionData): boolean {
    return new Date() < session.expiresAt;
  }
}

// ============================================================
// PostgreSQL-backed session store (per produzione)
// ============================================================
import { Pool, PoolClient } from 'pg';

export class PostgreSQLSessionStore implements SessionStore {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(sessionData: SessionData): Promise<string> {
    const sessionId = randomBytes(32).toString('hex');
    const now = new Date().toISOString();
    await this.pool.query(
      `INSERT INTO sessions (id, user_id, ip_address, user_agent, expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [sessionId, sessionData.userId, sessionData.ip, sessionData.userAgent,
       sessionData.expiresAt.toISOString(), sessionData.createdAt.toISOString(), sessionData.updatedAt.toISOString()]
    );
    return sessionId;
  }

  async get(sessionId: string): Promise<SessionData | null> {
    const result = await this.pool.query(
      'SELECT * FROM sessions WHERE id = $1', [sessionId]
    );
    if (result.rows.length === 0) return null;
    const row = result.rows[0];
    return {
      userId: row.user_id,
      ip: row.ip_address || '',
      userAgent: row.user_agent || '',
      expiresAt: new Date(row.expires_at),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  async update(sessionId: string, sessionData: SessionData): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE sessions SET ip_address = $1, user_agent = $2, expires_at = $3, updated_at = $4 WHERE id = $5`,
      [sessionData.ip, sessionData.userAgent, sessionData.expiresAt.toISOString(),
       new Date().toISOString(), sessionId]
    );
    return result.rowCount !== null && result.rowCount > 0;
  }

  async revoke(sessionId: string): Promise<boolean> {
    const result = await this.pool.query('DELETE FROM sessions WHERE id = $1', [sessionId]);
    return result.rowCount !== null && result.rowCount > 0;
  }

  async revokeAll(userId: string, excludeSessionId?: string): Promise<number> {
    let result: any;
    if (excludeSessionId) {
      result = await this.pool.query('DELETE FROM sessions WHERE user_id = $1 AND id != $2', [userId, excludeSessionId]);
    } else {
      result = await this.pool.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    }
    return result.rowCount || 0;
  }

  async cleanup(): Promise<number> {
    const result = await this.pool.query('DELETE FROM sessions WHERE expires_at <= $1', [new Date().toISOString()]);
    return result.rowCount || 0;
  }

  isValid(session: SessionData): boolean {
    return new Date() < session.expiresAt;
  }
}

// ============================================================
// Session configuration
// ============================================================
export interface SessionConfig {
  store: SessionStore;
  cookieName: string;
  maxAgeMs: number;       // Session duration (default: 15 min = 900000ms)
  cookieSecure: boolean;  // true in production (HTTPS only)
  cookieHttpOnly: boolean; // Always true
  cookieSameSite: 'lax' | 'strict' | 'none';
}

export function createSessionConfig(): SessionConfig {
  const NODE_ENV = process.env.NODE_ENV || 'development';
  const maxAge = parseInt(process.env.SESSION_MAX_AGE || '900000'); // 15 min default

  return {
    cookieName: 'eer_session',
    maxAgeMs: maxAge,
    cookieSecure: NODE_ENV === 'production',
    cookieHttpOnly: true,
    cookieSameSite: NODE_ENV === 'production' ? 'strict' : 'lax',
    store: null as any, // Set by caller
  };
}

// ============================================================
// Session token generation
// ============================================================
export function generateSessionToken(): string {
  return randomBytes(48).toString('hex');
}

// ============================================================
// Session cookie settings
// ============================================================
export function getCookieOptions(config: SessionConfig): Record<string, string | boolean | number> {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    maxAge: config.maxAgeMs, // milliseconds
    path: '/',
    // In production, use a partitioned cookie for cross-site
    ...(config.cookieSecure ? {} : {}),
  };
}
