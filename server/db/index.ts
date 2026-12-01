// ============================================================
// EER RecyclePro — Database Abstraction Layer
// PostgreSQL only
// ============================================================

import { Pool, PoolClient, QueryResult, QueryResultRow, types } from 'pg';
import { createClient, RedisClientType } from 'redis';

// Parse INT8 and BOOL correctly
types.setTypeParser(types.builtins.INT8, (val) => parseInt(val, 10));
types.setTypeParser(types.builtins.BOOL, (val) => val === 't');

// ============================================================
// Config
// ============================================================

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

function getDbConfig() {
  return {
    type: 'postgres' as const,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'eer_recyclepro',
    user: process.env.DB_USER || 'eer_user',
    password: process.env.DB_PASSWORD || '',
    ssl: process.env.DB_SSL === 'true',
  };
}

// ============================================================
// Database interface — unified async API
// ============================================================

export interface DBAdapter {
  query<T extends QueryResultRow = any>(sql: string, params?: any[]): Promise<T[]>;
  get<T extends QueryResultRow = any>(sql: string, params?: any[]): Promise<T | undefined>;
  run(sql: string, params?: any[]): Promise<{ changes: number; lastId?: string | number }>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  isConnected(): boolean;
  getPool(): Pool | null;
  getSessionClient(): Promise<PoolClient>;
}

// ============================================================
// PostgreSQL adapter — FULLY FUNCTIONAL
// ============================================================

class PostgreSQLAdapter implements DBAdapter {
  private pool: Pool;
  private initialized: boolean = false;
  private initPromise: Promise<void> | null = null;

  constructor(config: { host: string; port: number; database: string; user: string; password: string; ssl?: boolean }) {
    this.pool = new Pool({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      ssl: config.ssl ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    this.pool.on('error', (err) => {
      console.error('❌ PostgreSQL pool error:', err.message);
    });
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        await this.pool.query('SELECT 1');
        console.log('✅ PostgreSQL connection verified');
        this.initialized = true;
      } catch (err) {
        console.error('❌ PostgreSQL connection failed:', err);
        throw err;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  async query<T extends QueryResultRow = any>(sql: string, params?: any[]): Promise<T[]> {
    await this.ensureInitialized();
    const result = await this.pool.query(sql, params);
    return result.rows as T[];
  }

  async get<T extends QueryResultRow = any>(sql: string, params?: any[]): Promise<T | undefined> {
    await this.ensureInitialized();
    const result = await this.pool.query(sql, params);
    return result.rows[0] as T | undefined;
  }

  async run(sql: string, params?: any[]): Promise<{ changes: number; lastId?: string | number }> {
    await this.ensureInitialized();
    const result = await this.pool.query(sql, params);
    return { changes: result.rowCount || 0, lastId: undefined };
  }

  async exec(sql: string): Promise<void> {
    await this.ensureInitialized();
    const statements = sql.split(';').map(s => s.trim()).filter(s => s.length > 0);
    for (const statement of statements) {
      await this.pool.query(statement);
    }
  }

  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    await this.ensureInitialized();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  isConnected(): boolean {
    return this.pool.totalCount > 0;
  }

  getPool(): Pool {
    return this.pool;
  }

  async getSessionClient(): Promise<PoolClient> {
    await this.ensureInitialized();
    const client = await this.pool.connect();
    return client;
  }
}

// ============================================================
// Factory
// ============================================================

let dbInstance: DBAdapter | null = null;

export async function getDbAsync(): Promise<DBAdapter> {
  if (dbInstance) return dbInstance;

  const config = getDbConfig();

  dbInstance = new PostgreSQLAdapter({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: config.ssl,
  });
  console.log('✅ PostgreSQL connected');

  return dbInstance;
}

export function getDb(): DBAdapter {
  if (dbInstance) return dbInstance;

  const config = getDbConfig();
  dbInstance = new PostgreSQLAdapter({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: config.ssl,
  });
  return dbInstance;
}

export function closeDb(): Promise<void> {
  if (dbInstance) {
    return dbInstance.close();
  }
  return Promise.resolve();
}

export { PostgreSQLAdapter, isProduction, getDbConfig };
