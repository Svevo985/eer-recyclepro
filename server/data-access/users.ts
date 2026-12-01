// ============================================================
// EER RecyclePro — User Repository
// Data access layer per l'entità User
// ============================================================

import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { getDbAsync, DBAdapter } from '../db/index';

// ============================================================
// Minimal user profile — solo dati strettamente necessari
// ============================================================

export interface UserMinimal {
  id: string;
  email: string;
  auth_provider: string;
  status: string;
  created_at: string;
  last_login_at: string | null;
}

export interface UserWithPassword {
  id: string;
  email: string;
  password_hash: string;
  auth_provider: string;
  auth_provider_id: string | null;
  status: string;
  login_attempts: number;
  locked_until: string | null;
  created_at: string;
  last_login_at: string | null;
}

export interface CreateUserInput {
  email: string;
  password_hash: string;
  auth_provider: 'email' | 'google';
  auth_provider_id?: string | null;
}

export interface UpdateUserInput {
  last_login_at?: string;
  login_attempts?: number;
  locked_until?: string | null;
  password_hash?: string;
}

// ============================================================
// Repository functions
// ============================================================

export async function createUser(input: CreateUserInput): Promise<string> {
  const userId = randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const db = await getDbAsync();

  if (input.auth_provider === 'email') {
    await db.run(
      'INSERT INTO users (id, email, password_hash, auth_provider, status, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [userId, input.email, input.password_hash, input.auth_provider, 'active', now, now]
    );
  } else {
    await db.run(
      'INSERT INTO users (id, email, auth_provider, auth_provider_id, status, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [userId, input.email, input.auth_provider, input.auth_provider_id, 'active', now, now]
    );
  }

  return userId;
}

export async function getUserByEmail(email: string): Promise<UserWithPassword | UserMinimal | null> {
  const db = await getDbAsync();
  const result = await db.get<UserWithPassword>(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  return result || null;
}

export async function getUserById(id: string): Promise<UserMinimal | null> {
  const db = await getDbAsync();
  const result = await db.get<UserMinimal>(
    'SELECT id, email, auth_provider, status, created_at, last_login_at FROM users WHERE id = $1 AND status = $2',
    [id, 'active']
  );
  return result || null;
}

export async function getUserByAuthProvider(provider: string, providerId: string): Promise<UserMinimal | null> {
  const db = await getDbAsync();
  const result = await db.get<UserMinimal>(
    'SELECT id, email, auth_provider, status, created_at, last_login_at FROM users WHERE auth_provider = $1 AND auth_provider_id = $2 AND status = $3',
    [provider, providerId, 'active']
  );
  return result || null;
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<void> {
  const fields: string[] = [];
  const values: any[] = [];
  let idx = 1;

  if (input.last_login_at !== undefined) {
    fields.push(`last_login_at = $${idx++}`);
    values.push(input.last_login_at);
  }
  if (input.login_attempts !== undefined) {
    fields.push(`login_attempts = $${idx++}`);
    values.push(input.login_attempts);
  }
  if (input.locked_until !== undefined) {
    fields.push(`locked_until = $${idx++}`);
    values.push(input.locked_until);
  }
  if (input.password_hash !== undefined) {
    fields.push(`password_hash = $${idx++}`);
    values.push(input.password_hash);
  }

  fields.push(`updated_at = $${idx++}`);
  values.push(new Date().toISOString());
  values.push(id);

  const db = await getDbAsync();
  await db.run(
    `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}`,
    values
  );
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
