import { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { AccountStatus, Role } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { publishPortalEvent } from '../services/realtime.js';
import { hashToken, parseUserAgentSummary } from '../utils/crypto.js';
import { HybridRateLimitStore } from './cfRateLimitStore.js';

export const SESSION_COOKIE_NAME = 'lcap_session';

/**
 * Extracts normalized client IP using Express `trust proxy` configuration.
 * Strips IPv4-mapped IPv6 prefix (`::ffff:`) for clean display and consistent keying.
 */
export function getClientIp(req: Request): string {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
}

function getAuthenticatedRateKey(req: Request): string {
  const rawCookie = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (rawCookie && rawCookie.length > 16) {
    return `sess:${hashToken(rawCookie).slice(0, 24)}`;
  }
  return `ip:${getClientIp(req)}`;
}

function rateLimitHandler(defaultMessage: string) {
  return (_req: Request, res: Response) => {
    const retryAfter = Number(res.getHeader('Retry-After')) || 60;
    res.status(429).json({
      error: defaultMessage,
      retryAfterSeconds: retryAfter,
    });
  };
}

export interface AuthContext {
  userId: string;
  sessionId: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  mustChangePassword: boolean;
  fullName: string;
  isSuperAdmin: boolean;
  adminProfileId?: string;
  employeeProfileId?: string;
  managerProfileId?: string;
  sensitiveAccessVerifiedAt?: Date;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 200 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  store: new HybridRateLimitStore('auth'),
  keyGenerator: (req) => `auth:${getClientIp(req)}`,
  handler: rateLimitHandler(
    'Too many authentication attempts from this IP. Please try again in 15 minutes.'
  ),
});

export const otpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 200 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  store: new HybridRateLimitStore('otp'),
  keyGenerator: (req) => `otp:${getClientIp(req)}`,
  handler: rateLimitHandler(
    'Too many verification code requests. Please wait a few minutes before trying again.'
  ),
});

export const heartbeatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getAuthenticatedRateKey,
  handler: rateLimitHandler('Session heartbeat rate limit reached. Retrying automatically.'),
});

export const notificationsRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 500 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getAuthenticatedRateKey,
  handler: rateLimitHandler('Notification requests temporarily throttled. Please wait a moment.'),
});

export const sensitiveAdminRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 500 : 90,
  standardHeaders: true,
  legacyHeaders: false,
  store: new HybridRateLimitStore('sens'),
  keyGenerator: getAuthenticatedRateKey,
  handler: rateLimitHandler('Too many administrative security actions. Please wait a moment.'),
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 2000 : 600,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getAuthenticatedRateKey,
  skip: (req) =>
    req.path === '/events/stream' ||
    req.path === '/auth/session/heartbeat' ||
    req.path === '/health',
  handler: rateLimitHandler('Rate limit exceeded. Please slow down.'),
});

export function setSessionCookie(
  res: Response,
  rawSessionToken: string,
  rememberMe: boolean
): void {
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  res.cookie(SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
  });
}

export function signSessionJwt(sessionId: string, userId: string, rememberMe: boolean): string {
  return jwt.sign({ sid: sessionId, uid: userId }, env.jwtSecret, {
    expiresIn: rememberMe ? '30d' : '24h',
  });
}

function normalizeOrigin(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

export function getAllowedOrigins(req?: Request): Set<string> {
  const allowedOrigins = new Set<string>();

  const candidates = [
    env.appUrl,
    env.apiUrl,
    ...env.corsOrigins,
    process.env.APP_URL,
    process.env.API_URL,
    ...(process.env.CORS_ORIGINS || '').split(','),
    process.env.RAILWAY_PUBLIC_DOMAIN
      ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
      : '',
  ];

  for (const candidate of candidates) {
    const normalized = normalizeOrigin(candidate);
    if (normalized) allowedOrigins.add(normalized);
  }

  // Always allow exact production domains
  if (env.isProduction || process.env.NODE_ENV === 'production') {
    allowedOrigins.add('https://lcaptech.com');
    allowedOrigins.add('https://www.lcaptech.com');
  }

  if (!env.isProduction) {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://localhost:5174');
    allowedOrigins.add('http://localhost:4000');

    // Allow local dev/test host header only in non-production
    if (req) {
      const host = (req.headers.host || '').trim().toLowerCase();
      if (host.startsWith('localhost:') || host.startsWith('127.0.0.1:')) {
        const localOrigin = normalizeOrigin(`http://${host}`);
        if (localOrigin) allowedOrigins.add(localOrigin);
      }
    }
  }

  return allowedOrigins;
}

/**
 * Basic Origin / Referer CSRF safeguard for mutating requests using cookie auth.
 */
export function csrfOriginCheck(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }

  const rawOrigin = req.headers.origin;
  const rawReferer = req.headers.referer;
  const allowedOrigins = getAllowedOrigins(req);

  if (rawOrigin) {
    const normalizedOrigin = normalizeOrigin(rawOrigin);
    if (!normalizedOrigin || !allowedOrigins.has(normalizedOrigin)) {
      res.status(403).json({ error: 'Forbidden: Invalid request origin.' });
      return;
    }
  }

  if (!rawOrigin && rawReferer) {
    const refOrigin = normalizeOrigin(rawReferer);
    if (refOrigin && !allowedOrigins.has(refOrigin)) {
      res.status(403).json({ error: 'Forbidden: Invalid referer origin.' });
      return;
    }
  }

  next();
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawCookie = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (!rawCookie) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    let decoded: { sid: string; uid: string };
    try {
      decoded = jwt.verify(rawCookie, env.jwtSecret) as { sid: string; uid: string };
    } catch {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }

    const tokenHash = hashToken(rawCookie);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            adminProfile: { select: { id: true, fullName: true, isSuperAdmin: true } },
            employeeProfile: { select: { id: true, fullName: true } },
            managerProfile: { select: { id: true, fullName: true } },
          },
        },
      },
    });

    if (
      !session ||
      session.id !== decoded.sid ||
      session.userId !== decoded.uid ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.user.deletedAt !== null
    ) {
      if (
        session &&
        session.id === decoded.sid &&
        session.userId === decoded.uid &&
        session.revokedAt === null &&
        session.expiresAt <= new Date()
      ) {
        const now = new Date();
        const recentlyLogged = await prisma.loginActivity.findFirst({
          where: {
            userId: session.userId,
            status: 'SESSION_EXPIRED',
            createdAt: { gte: new Date(now.getTime() - 60_000) },
          },
          select: { id: true },
        });
        if (!recentlyLogged) {
          const ua = parseUserAgentSummary(session.userAgent || req.get('user-agent'));
          await prisma.loginActivity
            .create({
              data: {
                userId: session.userId,
                email: session.user.email,
                role: session.user.role,
                status: 'SESSION_EXPIRED',
                ipAddress: getClientIp(req),
                userAgent: session.userAgent || req.get('user-agent') || null,
                deviceName: ua.deviceName,
                browser: ua.browser,
                os: ua.os,
                failureReason: 'Session expired',
              },
            })
            .catch(() => {});
          publishPortalEvent({
            type: 'session.updated',
            targetUserId: session.userId,
            entityId: session.id,
          });
        }
      }
      clearSessionCookie(res);
      res.status(401).json({ error: 'Session is no longer active.' });
      return;
    }

    if (
      session.user.accountStatus === AccountStatus.SUSPENDED ||
      session.user.accountStatus === AccountStatus.ARCHIVED ||
      session.user.accountStatus === AccountStatus.INACTIVE ||
      session.user.accountStatus === AccountStatus.REJECTED
    ) {
      clearSessionCookie(res);
      res.status(403).json({ error: `Your account is currently ${session.user.accountStatus.toLowerCase()}.` });
      return;
    }

    const isSuperAdmin =
      session.user.role === Role.ADMIN &&
      Boolean(
        (env.adminEmail && session.user.email === env.adminEmail) ||
          session.user.adminProfile?.isSuperAdmin
      );

    const fullName =
      session.user.adminProfile?.fullName ||
      session.user.employeeProfile?.fullName ||
      session.user.managerProfile?.fullName ||
      (session.user.role === Role.ADMIN ? 'System Administrator' : session.user.email);

    req.auth = {
      userId: session.user.id,
      sessionId: session.id,
      sensitiveAccessVerifiedAt: session.sensitiveAccessVerifiedAt ?? session.createdAt,
      email: session.user.email,
      role: session.user.role,
      accountStatus: session.user.accountStatus,
      mustChangePassword: session.user.mustChangePassword,
      fullName,
      isSuperAdmin,
      adminProfileId: session.user.adminProfile?.id,
      employeeProfileId: session.user.employeeProfile?.id,
      managerProfileId: session.user.managerProfile?.id,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Forbidden: Insufficient role permissions.' });
      return;
    }
    next();
  };
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.auth.role !== Role.ADMIN || !req.auth.isSuperAdmin) {
    res.status(403).json({
      error: 'Forbidden: Only the primary Super Administrator can manage administrator accounts.',
    });
    return;
  }
  next();
}

export function requireActiveAccount(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.auth.accountStatus !== AccountStatus.ACTIVE) {
    res.status(403).json({
      error:
        'Your employment account is awaiting administrative activation before accessing this feature.',
      accountStatus: req.auth.accountStatus,
    });
    return;
  }
  next();
}

export function requirePasswordChanged(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.auth.mustChangePassword) {
    res.status(403).json({
      error: 'You must change your temporary password before accessing portal features.',
      requiresPasswordChange: true,
    });
    return;
  }
  next();
}
