import 'dotenv/config';

function requireSecret(name: string, minLength = 32): string {
  const val = (process.env[name] || '').trim();
  if (!val || val.length < minLength) {
    throw new Error(`Security configuration error: ${name} must be set with at least ${minLength} characters.`);
  }
  return val;
}

const railwayOrigin = process.env.RAILWAY_PUBLIC_DOMAIN
  ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
  : '';

const isProduction = process.env.NODE_ENV === 'production';
const rawCorsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT || 4000),
  appUrl: (process.env.APP_URL || railwayOrigin || (isProduction ? '' : 'http://localhost:5174')).replace(/\/$/, ''),
  apiUrl: (process.env.API_URL || railwayOrigin || (isProduction ? '' : 'http://localhost:4000')).replace(/\/$/, ''),
  corsOrigins: rawCorsOrigins,
  jwtSecret: requireSecret('JWT_SECRET', 32),
  encryptionKey: requireSecret('ENCRYPTION_KEY', 64),
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: (process.env.SMTP_PASS || '').trim(),
  smtpFrom: (process.env.SMTP_FROM || 'LCAPTECH Portal <no-reply@lcaptech.com>').trim(),
  awsRegion: (process.env.AWS_REGION || '').trim(),
  awsS3Bucket: (process.env.AWS_S3_BUCKET || '').trim(),
};

