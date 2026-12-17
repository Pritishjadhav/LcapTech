import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { createNotification } from '../services/notifications.js';
import { publishPortalEvent } from '../services/realtime.js';
import { parseUserAgentSummary } from '../utils/crypto.js';
import { getTodayKolkataISO, parseDateISO } from '../utils/dates.js';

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

router.get('/sessions', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const now = new Date();
    const recentWindowStart = new Date(now.getTime() - 24 * 3600 * 1000);

    const [activeSessions, recentClosedSessions] = await Promise.all([
      prisma.session.findMany({
        where: {
          userId: auth.userId,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        orderBy: { lastActiveAt: 'desc' },
      }),
      prisma.session.findMany({
        where: {
          userId: auth.userId,
          createdAt: { gte: recentWindowStart },
          OR: [{ revokedAt: { not: null } }, { expiresAt: { lte: now } }],
        },
        orderBy: { lastActiveAt: 'desc' },
        take: 10,
      }),
    ]);

    const sessions = [...activeSessions, ...recentClosedSessions];

    res.json({
      serverTime: now.toISOString(),
      sessions: sessions.map((s) => {
        const ua = parseUserAgentSummary(s.userAgent);
        const ageMs = Math.max(0, now.getTime() - s.lastActiveAt.getTime());
        const status = s.revokedAt
          ? 'REVOKED'
          : s.expiresAt <= now
            ? 'EXPIRED'
            : ageMs <= 25_000
              ? 'ACTIVE_NOW'
              : ageMs <= 5 * 60_000
                ? 'RECENTLY_ACTIVE'
                : 'INACTIVE';
        return {
          id: s.id,
          deviceName: ua.deviceName,
          browser: ua.browser,
          os: ua.os,
          ipAddress: s.ipAddress || '—',
          createdAt: s.createdAt.toISOString(),
          lastActiveAt: s.lastActiveAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          isCurrent: s.id === auth.sessionId,
          status,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/sessions/:sessionId', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const sessionId = String(req.params.sessionId);
    if (sessionId === auth.sessionId) {
      res.status(400).json({ error: 'Cannot revoke your current active session.' });
      return;
    }

    const target = await prisma.session.findFirst({
      where: { id: sessionId, userId: auth.userId, revokedAt: null },
    });
    if (!target) {
      res.status(404).json({ error: 'Active session not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: auth.userId,
        action: 'SESSION_REVOKED',
        entityType: 'SESSION',
        entityId: sessionId,
        ipAddress: req.ip,
        tx,
      });
      await createNotification({
        userId: auth.userId,
        notificationType: 'SESSION_REVOKED',
        title: 'Session Revoked',
        message: `An active session (${target.ipAddress || 'Unknown IP'}) was revoked from your Security Centre.`,
        tx,
      });
    });

    publishPortalEvent({
      type: 'session.updated',
      targetUserId: auth.userId,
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
    const auth = req.auth!;
    const period = typeof req.query.period === 'string' ? req.query.period : 'month';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const pageSize = Math.min(50, Math.max(5, Number(req.query.pageSize || 10) || 10));

    const now = new Date();
    const todayISO = getTodayKolkataISO(now);
    const todayDate = parseDateISO(todayISO);
    const istOffsetMs = 5.5 * 3600 * 1000;

    let dateFilter: { gte?: Date; lte?: Date } | undefined;
    if (period === 'today') {
      dateFilter = { gte: new Date(todayDate.getTime() - istOffsetMs) };
    } else if (period === '7d') {
      dateFilter = { gte: new Date(now.getTime() - 7 * 86400 * 1000) };
    } else if (period === 'month') {
      const mStart = new Date(
        Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), 1) - istOffsetMs
      );
      dateFilter = { gte: mStart };
    } else if (
      period === 'custom' &&
      typeof req.query.from === 'string' &&
      typeof req.query.to === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)
    ) {
      dateFilter = {
        gte: new Date(parseDateISO(req.query.from).getTime() - istOffsetMs),
        lte: new Date(parseDateISO(req.query.to).getTime() + 86400 * 1000 - istOffsetMs - 1),
      };
    }

    const where = {
      userId: auth.userId,
      ...(dateFilter ? { createdAt: dateFilter } : {}),
      ...(status !== 'all' ? { status: status.toUpperCase() } : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.loginActivity.count({ where }),
      prisma.loginActivity.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      items: rows.map((r) => ({
        id: r.id,
        status: r.status,
        ipAddress: r.ipAddress || '—',
        deviceName: r.deviceName || 'Unknown Device',
        browser: r.browser || 'Unknown Browser',
        os: r.os || 'Unknown OS',
        failureReason: r.failureReason || null,
        isSuspicious: r.isSuspicious,
        createdAt: r.createdAt.toISOString(),
      })),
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
