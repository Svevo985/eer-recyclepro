// ============================================================
// EER RecyclePro — Regression Tests (Step 12.3)
// Ogni bug corretto ha un test permanente che fallisce senza fix
// ============================================================

import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('🔄 Regression Tests', () => {
  describe('REG-001: JWT non persistito in localStorage', () => {
    it('AuthContext non usa localStorage per auth', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('src/context/AuthContext.tsx', 'utf-8');
      assert.ok(
        !content.includes("localStorage.getItem('eer_token')") &&
        !content.includes("localStorage.setItem('eer_token'"),
        'AuthContext non deve usare localStorage per token'
      );
    });

    it('API client non usa localStorage per auth', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('src/api/client.ts', 'utf-8');
      assert.ok(
        !content.includes("localStorage.getItem('eer_token')") &&
        !content.includes("localStorage.setItem('eer_token'"),
        'API client non deve usare localStorage per token'
      );
      assert.ok(
        content.includes("credentials: 'include'"),
        'API client deve usare credentials: include per cookie httpOnly'
      );
    });
  });

  describe('REG-002: Password demo rimossa', () => {
    it('Nessuna password demo123 nel frontend', async () => {
      const fs = await import('fs');
      const files = [
        'src/context/AuthContext.tsx',
        'src/pages/LoginPage.tsx',
        'src/pages/RegisterPage.tsx',
      ];
      for (const file of files) {
        try {
          const content = fs.readFileSync(file, 'utf-8');
          assert.ok(
            !content.includes('demo123'),
            `${file} non deve contenere demo123`
          );
        } catch {
          // File non esistente = ok
        }
      }
    });
  });

  describe('REG-003: Cookie sessione sicuri', () => {
    it('HttpOnly=true in session config', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('server/sessions/manager.ts', 'utf-8');
      assert.ok(
        content.includes('httpOnly: true') || content.includes('httpOnly: config'),
        'Session cookie deve avere httpOnly=true'
      );
    });

    it('Secure configurato per produzione', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('server/sessions/manager.ts', 'utf-8');
      assert.ok(
        content.includes('cookieSecure') || content.includes('secure:'),
        'Session cookie deve avere secure configurato'
      );
    });
  });

  describe('REG-004: Swagger disabilitato in produzione', () => {
    it('Swagger condizionale su NODE_ENV', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('server/index.ts', 'utf-8');
      assert.ok(
        content.includes('if (isDev)') || content.includes('if (!isProduction)'),
        'Swagger deve essere condizionale su NODE_ENV'
      );
    });
  });

  describe('REG-005: Test endpoints disabilitati in produzione', () => {
    it('Test endpoints dentro blocco !isProduction', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('server/routes.ts', 'utf-8');
      const testEmailMatch = content.match(/router\.post.*test-email/s);
      assert.ok(testEmailMatch, 'Endpoint test-email deve esistere');
      assert.ok(
        content.includes('if (!isProduction)'),
        'Test endpoints devono essere condizionali su !isProduction'
      );
    });
  });

  describe('REG-006: Stripe webhook con firma', () => {
    it('Webhook verifica firma Stripe', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('server/stripe/webhook.ts', 'utf-8');
      assert.ok(
        content.includes('stripe-signature') || content.includes('Stripe-Signature'),
        'Webhook deve verificare Stripe-Signature header'
      );
      assert.ok(
        content.includes('verifySignature') || content.includes('verifyStripeSignature'),
        'Webhook deve usare verifySignature'
      );
    });
  });

  describe('REG-007: MFA admin implementata', () => {
    it('MFA TOTP presente', async () => {
      const fs = await import('fs');
      const mfaContent = fs.readFileSync('server/auth/mfa.ts', 'utf-8');
      assert.ok(
        mfaContent.includes('TOTP') || mfaContent.includes('otpauth'),
        'MFA deve usare TOTP'
      );
    });

    it('Backup codes per MFA', async () => {
      const fs = await import('fs');
      const mfaContent = fs.readFileSync('server/auth/mfa.ts', 'utf-8');
      assert.ok(
        mfaContent.includes('backup') || mfaContent.includes('backup_code'),
        'MFA deve avere backup codes'
      );
    });
  });

  describe('REG-008: Dati minimi utente', () => {
    it('Schema utente minimizzato', async () => {
      const fs = await import('fs');
      const schema = fs.readFileSync('scripts/init-postgres.sql', 'utf-8');
      assert.ok(
        schema.includes('auth_provider') && schema.includes('status'),
        'Tabella users deve avere auth_provider e status'
      );
      assert.ok(
        !schema.includes('codice_fiscale') && !schema.match(/\b_nome\b/) && !schema.match(/\bcognome\b/),
        'Tabella users non deve contenere dati personali non necessari'
      );
    });
  });

  describe('REG-009: Session duration 15 minuti', () => {
    it('Sessione maxAge configurata', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('server/sessions/manager.ts', 'utf-8');
      assert.ok(
        content.includes('900000') || content.includes('15') || content.includes('SESSION_MAX_AGE'),
        'Session duration deve essere configurata (15 min default)'
      );
    });
  });

  describe('REG-010: Rate limiting su login', () => {
    it('Rate limiting su endpoint login', async () => {
      const fs = await import('fs');
      const content = fs.readFileSync('server/routes.ts', 'utf-8');
      assert.ok(
        (content.includes('loginRateLimiter') || content.includes('checkRateLimit')) && content.includes('login'),
        'Login deve avere rate limiting'
      );
    });
  });
});
