// ============================================================
// EER RecyclePro — Google OAuth Authentication
// ============================================================

import { randomBytes } from 'crypto';
import type { Request, Response } from 'express';
import type { SessionConfig } from '../sessions/manager';
import { createSession } from '../sessions/middleware';

// ============================================================
// Google OAuth configuration
// ============================================================
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/auth/google/callback';

// Minimal scopes: only email and profile
const GOOGLE_SCOPES = ['email', 'profile'];

export function isGoogleOAuthConfigured(): boolean {
  return !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
}

// ============================================================
// Google OAuth — Authorization URL
// ============================================================
export function getGoogleAuthUrl(): string {
  const state = randomBytes(32).toString('hex');
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: GOOGLE_SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

// ============================================================
// Google OAuth — Callback handler
// ============================================================
export async function handleGoogleCallback(
  req: Request,
  res: Response,
  sessionConfig: SessionConfig,
  code: string,
  state: string
): Promise<{ success: boolean; error?: string }> {
  // Validate state (CSRF protection)
  const savedState = req.cookies?.['google_oauth_state'];
  if (!savedState || savedState !== state) {
    return { success: false, error: 'Stato OAuth non valido (CSRF protection)'};
  }

  // Exchange code for tokens
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: GOOGLE_CALLBACK_URL,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenResponse.ok) {
    console.error('❌ Google OAuth token exchange failed:', await tokenResponse.text());
    return { success: false, error: 'Errore nell\'autenticazione Google' };
  }

  const tokens: { access_token: string } = (await tokenResponse.json()) as { access_token: string };

  // Get user info from Google
  const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  if (!profileResponse.ok) {
    console.error('❌ Google OAuth profile fetch failed:', await profileResponse.text());
    return { success: false, error: 'Errore nel recupero del profilo Google' };
  }

  const profile: { id: string; email: string; name: string; email_verified: boolean } = (await profileResponse.json()) as { id: string; email: string; name: string; email_verified: boolean };

  // profile: { id, email, name, picture, email_verified }
  const { id: googleSub, email } = profile;

  if (!email || !profile.email_verified) {
    return { success: false, error: 'Email non verificata da Google' };
  }

  // Import database
  const { getDbAsync } = await import('../db/index');
  const db = await getDbAsync();

  // Check if user exists
  const existingUser = await db.get(
    'SELECT id FROM users WHERE auth_provider = $1 AND auth_provider_id = $2',
    ['google', googleSub]
  ) as { id: string } | undefined;

  let userId: string;

  if (!existingUser) {
    // Create new user (minimizzato)
    userId = randomBytes(16).toString('hex');
    db.run(
      'INSERT INTO users (id, email, auth_provider, auth_provider_id, status, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [userId, email, 'google', googleSub, 'active', new Date().toISOString()]
    );
  } else {
    userId = existingUser.id;
  }

  // Create session (cookie-based)
  await createSession(req, res, sessionConfig, userId);

  // Clear state cookie
  res.clearCookie('google_oauth_state', { path: '/api/auth' });

  // Redirect to frontend
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  res.redirect(`${frontendUrl}/search`);

  return { success: true };
}

// ============================================================
// Google OAuth — Logout (revoke)
// ============================================================
export function getGoogleLogoutUrl(): string {
  return `https://accounts.google.com/logout`;
}
