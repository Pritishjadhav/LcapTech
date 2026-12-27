import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/**
 * Hashes a password using native BoringSSL scrypt on Cloudflare Workers
 * (fast C++ execution within the 10ms Free-tier CPU budget) or bcrypt(12) on Node/Railway.
 */
export async function hashPassword(password: string): Promise<string> {
  if (
    process.env.CLOUDFLARE_WORKER === 'true' ||
    process.env.SEED_TARGET === 'cloudflare'
  ) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = await scryptAsync(password, salt, SCRYPT_KEYLEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
    });
    return `$scrypt$N=${SCRYPT_N},r=${SCRYPT_R},p=${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
  }
  return bcrypt.hash(password, 12);
}

/**
 * Verifies a password against both legacy bcrypt ($2a$/$2b$/$2y$) hashes
 * and native scrypt ($scrypt$) hashes.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith('$scrypt$')) {
    const parts = storedHash.split('$');
    // Format: ['', 'scrypt', 'N=16384,r=8,p=1', '<salt>', '<hex>']
    if (parts.length !== 5) return false;
    const params = Object.fromEntries(
      parts[2].split(',').map((kv) => {
        const [k, v] = kv.split('=');
        return [k, Number(v)];
      })
    );
    const salt = parts[3];
    const expectedHex = parts[4];
    if (!salt || !expectedHex) return false;
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const derived = await scryptAsync(password, salt, expectedBuf.length, {
      N: params.N || SCRYPT_N,
      r: params.r || SCRYPT_R,
      p: params.p || SCRYPT_P,
    });
    return (
      derived.length === expectedBuf.length &&
      crypto.timingSafeEqual(derived, expectedBuf)
    );
  }
  return bcrypt.compare(password, storedHash);
}
