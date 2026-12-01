// ============================================================
// EER RecyclePro — MFA TOTP for Admin
// Obbligatoria per l'admin, generata lato server
// ============================================================

import { randomBytes, createHash } from 'crypto';
import { TOTP } from 'otpauth';

// ============================================================
// Generate TOTP secret (32 bytes base32 encoded)
// ============================================================
export function generateMfaSecret(): string {
  const secret = randomBytes(20); // 20 bytes = 160 bits
  return toBase32(secret);
}

// ============================================================
// Generate TOTP URI for QR code
// ============================================================
export function generateMfaUri(secret: string, email: string, appName: string = 'EER RecyclePro'): string {
  const totp = new TOTP({
    issuer: appName,
    label: email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret,
  });
  return totp.toString();
}

// ============================================================
// Verify TOTP code
// ============================================================
export function verifyMfaCode(secret: string, code: string, window: number = 1): boolean {
  const totp = new TOTP({
    issuer: 'EER RecyclePro',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret,
  });
  return totp.validate({ token: code, window }) !== null;
}

// ============================================================
// Generate backup codes (10 codes, 16 chars each)
// ============================================================
export function generateBackupCodes(count: number = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    codes.push(randomBytes(10).toString('hex').slice(0, 16));
  }
  return codes;
}

// ============================================================
// Hash backup codes (store hashed, verify by hashing input)
// ============================================================
export function hashBackupCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

export function verifyBackupCode(storedHash: string, inputCode: string): boolean {
  return createHash('sha256').update(inputCode).digest('hex') === storedHash;
}

// ============================================================
// Base32 encoding
// ============================================================
function toBase32(buffer: Buffer): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let result = '';
  let bits = 0;
  let value = 0;

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      result += alphabet[(value >> bits) & 0x1f];
    }
  }

  if (bits > 0) {
    result += alphabet[(value << (5 - bits)) & 0x1f];
  }

  return result;
}
