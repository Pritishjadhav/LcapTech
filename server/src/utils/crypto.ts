import crypto from 'crypto';
import { env } from '../config/env.js';

function getKeyBuffer(): Buffer {
  const keyHex = env.encryptionKey.slice(0, 64);
  return Buffer.from(keyHex, 'hex');
}

/**
 * Encrypts sensitive PII/financial values using AES-256-GCM at rest.
 */
export function encryptField(plainText: string | null | undefined): string | null {
  if (!plainText) return null;
  const trimmed = String(plainText).trim();
  if (!trimmed) return null;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts AES-256-GCM stored ciphertexts (`iv:tag:ciphertext`).
 */
export function decryptField(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const parts = String(payload).split(':');
  if (parts.length !== 3) return null;

  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getKeyBuffer(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskAadhaar(aadhaar: string | null | undefined): string {
  if (!aadhaar) return 'Not Provided';
  const digits = aadhaar.replace(/\D/g, '');
  if (digits.length < 4) return 'XXXX-XXXX-XXXX';
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

export function maskPan(pan: string | null | undefined): string {
  if (!pan) return 'Not Provided';
  const clean = pan.trim().toUpperCase();
  if (clean.length !== 10) return 'XXXXX****X';
  return `${clean.slice(0, 2)}XXX****${clean.slice(-1)}`;
}

export function maskAccountNumber(account: string | null | undefined): string {
  if (!account) return 'Not Provided';
  const clean = account.replace(/\s+/g, '');
  if (clean.length <= 4) return `XXXX${clean}`;
  return `${'X'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function maskIdentifier(val: string | null | undefined, visible = 4): string {
  if (!val) return 'Not Provided';
  const clean = String(val).trim();
  if (clean.length <= visible) return 'XXXX';
  return `${'X'.repeat(clean.length - visible)}${clean.slice(-visible)}`;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateTemporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const special = '@#$%&*!';
  const pick = (pool: string) => pool[crypto.randomInt(pool.length)];
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(special),
    pick(upper + lower + digits),
    pick(upper + lower + digits),
    pick(upper + lower + digits),
    pick(special),
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// ============================================================
// RFC 6238 TOTP Two-Factor Authentication (No external deps)
// ============================================================
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(bytes = 20): string {
  const buf = crypto.randomBytes(bytes);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32ToBuffer(base32: string): Buffer {
  const clean = base32.replace(/=+$/, '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpCode(secret: string, windowOffset = 0): string {
  const key = base32ToBuffer(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + windowOffset;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1000000;

  return String(code).padStart(6, '0');
}

export function verifyTotpCode(secret: string, token: string): boolean {
  return verifyTotpCodeWithStep(secret, token).valid;
}

export function verifyTotpCodeWithStep(
  secret: string,
  token: string
): { valid: boolean; step?: string } {
  const normalized = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return { valid: false };

  const baseCounter = Math.floor(Date.now() / 1000 / 30);
  for (const offset of [-1, 0, 1]) {
    const expected = generateTotpCode(secret, offset);
    if (
      crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(normalized, 'utf8'))
    ) {
      return { valid: true, step: String(baseCounter + offset) };
    }
  }
  return { valid: false };
}

export function generateRecoveryCodes(count = 8): string[] {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    let raw = '';
    const bytes = crypto.randomBytes(8);
    for (let j = 0; j < 8; j++) {
      raw += alphabet[bytes[j] % alphabet.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export function parseUserAgentSummary(ua?: string | null): {
  deviceName: string;
  browser: string;
  os: string;
} {
  const s = ua || '';
  if (!s) {
    return { deviceName: 'Unknown Device', browser: 'Unknown Browser', os: 'Unknown OS' };
  }

  let os = 'Unknown OS';
  if (/Windows NT/i.test(s)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(s)) os = 'macOS';
  else if (/iPhone|iPad|iPod/i.test(s)) os = 'iOS';
  else if (/Android/i.test(s)) os = 'Android';
  else if (/Linux/i.test(s)) os = 'Linux';

  let browser = 'Unknown Browser';
  if (/Edg\//i.test(s)) browser = 'Microsoft Edge';
  else if (/OPR\//i.test(s)) browser = 'Opera';
  else if (/Chrome\//i.test(s) && !/Edg\//i.test(s)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(s)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) browser = 'Safari';
  else if (/supertest|node/i.test(s)) browser = 'API Client';

  const deviceName =
    /iPhone/i.test(s)
      ? 'iPhone'
      : /iPad/i.test(s)
        ? 'iPad'
        : /Android/i.test(s)
          ? 'Android Device'
          : /Macintosh/i.test(s)
            ? 'Mac Desktop'
            : /Windows/i.test(s)
              ? 'Windows PC'
              : `${os} Device`;

  return { deviceName, browser, os };
}

