import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import {
  getClientIp,
  requireAuth,
  requirePasswordChanged,
  requireRole,
  sensitiveAdminRateLimiter,
} from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { createNotification } from '../services/notifications.js';
import { publishPortalEvent } from '../services/realtime.js';
import { parseUserAgentSummary } from '../utils/crypto.js';

const router = Router();
router.use(requireAuth, requirePasswordChanged, requireRole(Role.ADMIN));

const DEFAULT_ALERT_PREFS: Record<string, boolean> = {
  SEC_ALERT_NEW_DEVICE_INAPP: true,
  SEC_ALERT_NEW_DEVICE_EMAIL: true,
  SEC_ALERT_FAILED_LOGIN_INAPP: true,
  SEC_ALERT_FAILED_LOGIN_EMAIL: true,
  SEC_ALERT_PASSWORD_CHANGED_INAPP: true,
  SEC_ALERT_PASSWORD_CHANGED_EMAIL: true,
  SEC_ALERT_2FA_CHANGE_INAPP: true,
  SEC_ALERT_2FA_CHANGE_EMAIL: true,
  SEC_ALERT_SUSPICIOUS_INAPP: true,
  SEC_ALERT_SUSPICIOUS_EMAIL: true,
  SEC_ALERT_SESSION_REVOKED_INAPP: true,
  SEC_ALERT_SESSION_REVOKED_EMAIL: false,
};

async function getSecurityAlertPrefs(): Promise<Record<string, boolean>> {
  const keys = Object.keys(DEFAULT_ALERT_PREFS);
  const rows = await prisma.systemSetting.findMany({ where: { key: { in: keys } } });
  const prefs = { ...DEFAULT_ALERT_PREFS };
  for (const r of rows) {
    prefs[r.key] = r.value === 'true';
  }
  return prefs;
}

router.get('/overview', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400 * 1000);

    const [user, activeSessionsCount, lastLogin, suspiciousCount, alerts] = await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.userId },
        select: {
          twoFactorEnabled: true,
          twoFactorRecoveryCodes: true,
          lastPasswordChangedAt: true,
        },
      }),
      prisma.session.count({
        where: {
          userId: auth.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
      prisma.loginActivity.findFirst({
        where: { userId: auth.userId, status: 'SUCCESS' },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.loginActivity.count({
        where: {
          userId: auth.userId,
          isSuspicious: true,
          createdAt: { gte: sevenDaysAgo },
        },
      }),
      getSecurityAlertPrefs(),
    ]);

    const recoveryCodes = Array.isArray(user?.twoFactorRecoveryCodes)
      ? (user!.twoFactorRecoveryCodes as Array<{ usedAt: string | null }>)
      : [];
    const unusedRecoveryCodesCount = recoveryCodes.filter((c) => !c.usedAt).length;

    res.json({
      accountProtectionStatus: user?.twoFactorEnabled ? 'ENHANCED_2FA' : 'STANDARD',
      twoFactorEnabled: Boolean(user?.twoFactorEnabled),
      unusedRecoveryCodesCount,
      activeSessionsCount,
      lastPasswordChangedAt: user?.lastPasswordChangedAt
        ? user.lastPasswordChangedAt.toISOString()
        : null,
      lastSuccessfulLogin: lastLogin
        ? {
            createdAt: lastLogin.createdAt.toISOString(),
            ipAddress: lastLogin.ipAddress || '—',
            deviceName: lastLogin.deviceName || 'Unknown Device',
            browser: lastLogin.browser || 'Unknown Browser',
          }
        : null,
      recentSuspiciousCount: suspiciousCount,
      alerts,
    });
  } catch (err) {
    next(err);
  }
});

function resolveUserMeta(user: {
  email: string;
  role: Role;
  employeeProfile?: { fullName: string; employeeCode?: string } | null;
  managerProfile?: { fullName: string; managerCode?: string } | null;
  adminProfile?: { fullName: string; adminCode?: string } | null;
} | null | undefined, fallbackEmail?: string, fallbackRole?: Role) {
  const role = user?.role || fallbackRole || Role.EMPLOYEE;
  const email = user?.email || fallbackEmail || '—';
  const userName =
    user?.adminProfile?.fullName ||
    user?.employeeProfile?.fullName ||
    user?.managerProfile?.fullName ||
    (role === Role.ADMIN ? 'System Administrator' : email);
  const employeeId =
    user?.employeeProfile?.employeeCode ||
    user?.managerProfile?.managerCode ||
    user?.adminProfile?.adminCode ||
    '—';
  return { userName, employeeId, email, role };
}

router.get('/sessions', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const now = new Date();
    const twelveHoursAgo = new Date(now.getTime() - 12 * 3600 * 1000);
    const roleParam =
      typeof req.query.role === 'string' ? req.query.role.toUpperCase() : 'ALL';
    const validRole =
      roleParam === 'EMPLOYEE' || roleParam === 'MANAGER' || roleParam === 'ADMIN'
        ? (roleParam as Role)
        : null;
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const pageSize = Math.min(50, Math.max(5, Number(req.query.pageSize || 15) || 15));

    const userFilter = validRole ? { user: { role: validRole } } : {};

    const [activeSessions, recentClosedSessions, allActiveForCounts] = await Promise.all([
      prisma.session.findMany({
        where: {
          revokedAt: null,
          expiresAt: { gt: now },
          lastActiveAt: { gte: twelveHoursAgo },
          ...userFilter,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              employeeProfile: { select: { fullName: true, employeeCode: true } },
              managerProfile: { select: { fullName: true, managerCode: true } },
              adminProfile: { select: { fullName: true, adminCode: true } },
            },
          },
        },
        orderBy: { lastActiveAt: 'desc' },
      }),
      prisma.session.findMany({
        where: {
          lastActiveAt: { gte: twelveHoursAgo },
          OR: [{ revokedAt: { not: null } }, { expiresAt: { lte: now } }],
          ...userFilter,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              employeeProfile: { select: { fullName: true, employeeCode: true } },
              managerProfile: { select: { fullName: true, managerCode: true } },
              adminProfile: { select: { fullName: true, adminCode: true } },
            },
          },
        },
        orderBy: { lastActiveAt: 'desc' },
        take: 30,
      }),
      prisma.session.findMany({
        where: {
          revokedAt: null,
          expiresAt: { gt: now },
          lastActiveAt: { gte: twelveHoursAgo },
        },
        select: { user: { select: { role: true } } },
      }),
    ]);

    const combined = [...activeSessions, ...recentClosedSessions];
    const total = combined.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const paged = combined.slice((safePage - 1) * pageSize, safePage * pageSize);

    const roleCounts = {
      ALL: allActiveForCounts.length,
      EMPLOYEE: allActiveForCounts.filter((s) => s.user.role === Role.EMPLOYEE).length,
      MANAGER: allActiveForCounts.filter((s) => s.user.role === Role.MANAGER).length,
      ADMIN: allActiveForCounts.filter((s) => s.user.role === Role.ADMIN).length,
    };

    res.json({
      serverTime: now.toISOString(),
      windowHours: 12,
      activeTotalCount: activeSessions.length,
      roleCounts,
      total,
      page: safePage,
      pageSize,
      totalPages,
      sessions: paged.map((s) => {
        const ua = parseUserAgentSummary(s.userAgent);
        const meta = resolveUserMeta(s.user);
        const ageMs = Math.max(0, now.getTime() - s.lastActiveAt.getTime());
        const status = s.revokedAt
          ? 'REVOKED'
          : s.expiresAt <= now
            ? 'EXPIRED'
            : ageMs <= 20_000
              ? 'ACTIVE_NOW'
              : ageMs <= 5 * 60_000
                ? 'RECENTLY_ACTIVE'
                : ageMs <= 15 * 60_000
                  ? 'INACTIVE'
                  : 'OFFLINE';
        return {
          id: s.id,
          userId: s.userId,
          userName: meta.userName,
          employeeId: meta.employeeId,
          email: meta.email,
          role: meta.role,
          deviceName: ua.deviceName,
          browser: ua.browser,
          os: ua.os,
          ipAddress: s.ipAddress || '—',
          createdAt: s.createdAt.toISOString(),
          lastActiveAt: s.lastActiveAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          revokedAt: s.revokedAt ? s.revokedAt.toISOString() : null,
          isCurrent: s.id === auth.sessionId,
          status,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/sessions/:sessionId', sensitiveAdminRateLimiter, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const sessionId = String(req.params.sessionId);
    if (sessionId === auth.sessionId) {
      res.status(400).json({ error: 'Cannot revoke your current active session.' });
      return;
    }

    const target = await prisma.session.findFirst({
      where: { id: sessionId, revokedAt: null },
      include: { user: { select: { id: true, email: true, role: true } } },
    });
    if (!target) {
      res.status(404).json({ error: 'Active session not found.' });
      return;
    }

    const clientIp = getClientIp(req);
    const ua = parseUserAgentSummary(target.userAgent);

    await prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
      await tx.loginActivity.create({
        data: {
          userId: target.user.id,
          email: target.user.email,
          role: target.user.role,
          status: 'SESSION_REVOKED',
          ipAddress: target.ipAddress || clientIp,
          userAgent: target.userAgent || null,
          deviceName: ua.deviceName,
          browser: ua.browser,
          os: ua.os,
          failureReason: `Revoked by administrator (${auth.email})`,
        },
      });
      await recordAuditLog({
        performedBy: auth.userId,
        action: 'SESSION_REVOKED',
        entityType: 'SESSION',
        entityId: sessionId,
        newValue: { targetUserId: target.userId, targetEmail: target.user.email, targetRole: target.user.role },
        ipAddress: clientIp,
        tx,
      });
      await createNotification({
        userId: target.userId,
        notificationType: 'SESSION_REVOKED',
        title: 'Session Revoked',
        message: `Your session (${ua.deviceName} · ${target.ipAddress || 'Unknown IP'}) was revoked by an administrator.`,
        tx,
      });
    });

    publishPortalEvent({
      type: 'session.updated',
      targetUserId: target.userId,
      entityId: sessionId,
    });

    res.json({ message: 'Session revoked successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post('/sessions/revoke-others', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.session.updateMany({
        where: {
          userId: auth.userId,
          id: { not: auth.sessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      await recordAuditLog({
        performedBy: auth.userId,
        action: 'OTHER_SESSIONS_REVOKED',
        entityType: 'USER',
        entityId: auth.userId,
        newValue: { revokedCount: updated.count },
        ipAddress: req.ip,
        tx,
      });

      return updated.count;
    });

    publishPortalEvent({
      type: 'session.updated',
      targetUserId: auth.userId,
    });

    res.json({
      message: `Signed out from ${result} other active device${result === 1 ? '' : 's'}.`,
      revokedCount: result,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/login-activity', async (req, res, next) => {
  try {
    const statusParam =
      typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
    const roleParam =
      typeof req.query.role === 'string' ? req.query.role.toUpperCase() : 'ALL';
    const validRole =
      roleParam === 'EMPLOYEE' || roleParam === 'MANAGER' || roleParam === 'ADMIN'
        ? (roleParam as Role)
        : null;
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const pageSize = Math.min(50, Math.max(5, Number(req.query.pageSize || 10) || 10));

    const now = new Date();
    const twelveHoursAgo = new Date(now.getTime() - 12 * 3600 * 1000);

    const where = {
      createdAt: { gte: twelveHoursAgo },
      ...(validRole ? { role: validRole } : {}),
      ...(statusParam !== 'ALL' ? { status: statusParam } : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.loginActivity.count({ where }),
      prisma.loginActivity.findMany({
        where,
        include: {
          user: {
            select: {
              email: true,
              role: true,
              employeeProfile: { select: { fullName: true } },
              managerProfile: { select: { fullName: true } },
              adminProfile: { select: { fullName: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      windowHours: 12,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      items: rows.map((r) => {
        const meta = resolveUserMeta(r.user, r.email, r.role);
        return {
          id: r.id,
          userName: meta.userName,
          email: meta.email,
          role: meta.role,
          status: r.status,
          ipAddress: r.ipAddress || '—',
          deviceName: r.deviceName || 'Unknown Device',
          browser: r.browser || 'Unknown Browser',
          os: r.os || 'Unknown OS',
          failureReason: r.failureReason || null,
          isSuspicious: r.isSuspicious,
          createdAt: r.createdAt.toISOString(),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const logs = await prisma.auditLog.findMany({
      where: {
        performedBy: auth.userId,
        action: {
          in: [
            'PASSWORD_CHANGED',
            'USER_LOGIN',
            'USER_LOGIN_FAILED',
            'ACCOUNT_LOCKED',
            'ADMIN_2FA_ENABLED',
            'ADMIN_2FA_DISABLED',
            'ADMIN_2FA_RECOVERY_REGENERATED',
            'SESSION_REVOKED',
            'OTHER_SESSIONS_REVOKED',
            'SECURITY_ALERTS_UPDATED',
            'SYSTEM_SETTINGS_UPDATED',
          ],
        },
      },
      include: {
        actor: {
          select: {
            email: true,
            adminProfile: { select: { fullName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    res.json({
      logs: logs.map((l) => ({
        id: l.id,
        action: l.action,
        entityType: l.entityType,
        actorName: l.actor?.adminProfile?.fullName || l.actor?.email || 'Administrator',
        ipAddress: l.ipAddress || '—',
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

const alertsSchema = z.object({
  alerts: z.record(z.string(), z.boolean()),
});

router.put('/alerts', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = alertsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid security alert preferences.' });
      return;
    }

    const allowedKeys = new Set(Object.keys(DEFAULT_ALERT_PREFS));
    const entries = Object.entries(parsed.data.alerts).filter(([k]) => allowedKeys.has(k));

    await prisma.$transaction(async (tx) => {
      for (const [key, val] of entries) {
        await tx.systemSetting.upsert({
          where: { key },
          update: { value: String(val), updatedBy: auth.userId },
          create: { key, value: String(val), updatedBy: auth.userId },
        });
      }
      await recordAuditLog({
        performedBy: auth.userId,
        action: 'SECURITY_ALERTS_UPDATED',
        entityType: 'SYSTEM_SETTING',
        entityId: 'security_alerts',
        newValue: Object.fromEntries(entries),
        ipAddress: req.ip,
        tx,
      });
    });

    const alerts = await getSecurityAlertPrefs();
    res.json({ message: 'Security alert preferences saved.', alerts });
  } catch (err) {
    next(err);
  }
});

export default router;
