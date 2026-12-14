import { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { AccountStatus, Role } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { hashToken } from '../utils/crypto.js';

export const SESSION_COOKIE_NAME = 'lcap_session';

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
  max: process.env.NODE_ENV === 'test' ? 200 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts from this IP. Please try again in 15 minutes.',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Please slow down.' },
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

/**
 * Basic Origin / Referer CSRF safeguard for mutating requests using cookie auth.
 */
export function csrfOriginCheck(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const allowedOrigins = new Set<string>(
    [env.appUrl, env.apiUrl, ...env.corsOrigins].filter(Boolean)
  );

  if (!env.isProduction) {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://localhost:5174');
    allowedOrigins.add('http://localhost:4000');
  }

  if (origin && !allowedOrigins.has(origin)) {
    res.status(403).json({ error: 'Forbidden: Invalid request origin.' });
    return;
  }

  if (!origin && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowedOrigins.has(refOrigin)) {
        res.status(403).json({ error: 'Forbidden: Invalid referer origin.' });
        return;
      }
    } catch {
      // ignore malformed referer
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
