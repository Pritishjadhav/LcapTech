import crypto from 'crypto';
import { AccountStatus, Role } from '@prisma/client';
import { hashPassword } from '../utils/password.js';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { generateRandomToken, hashToken } from '../utils/crypto.js';
import { recordAuditLog } from './audit.js';
import {
  buildPasswordResetConfirmationEmail,
  buildPasswordResetOtpEmail,
} from './emailTemplates.js';
import { isPasswordRecoveryConfigured, sendTransactionalEmail } from './mailer.js';
import { createNotification } from './notifications.js';
import { getAllSettingsMap } from './settingsService.js';
import { getTodayKolkataISO, parseDateISO } from '../utils/dates.js';

export type RecoveryPortal = 'employee' | 'manager' | 'admin';

const PORTAL_ROLE_MAP: Record<RecoveryPortal, Role> = {
  employee: Role.EMPLOYEE,
  manager: Role.MANAGER,
  admin: Role.ADMIN,
};

const PORTAL_LABEL_MAP: Record<RecoveryPortal, string> = {
  employee: 'Employee Portal',
  manager: 'Manager Portal',
  admin: 'Admin Portal',
};

const PORTAL_LOGIN_PATH_MAP: Record<RecoveryPortal, string> = {
  employee: '/employee/login',
  manager: '/manager/login',
  admin: '/admin/login',
};

export const GENERIC_OTP_SENT_MESSAGE =
  'If an eligible account exists, a verification code will be sent to your email address.';

export const RECOVERY_UNAVAILABLE_MESSAGE =
  'Password recovery is temporarily unavailable. Please contact support.';

export class RecoveryServiceError extends Error {
  statusCode: number;
  extra?: Record<string, unknown>;

  constructor(statusCode: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.extra = extra;
  }
}

function getHmacKey(): string {
  if (env.otpHmacSecret.length >= 32) {
    return env.otpHmacSecret;
  }
  if (process.env.NODE_ENV === 'test') {
    return env.jwtSecret;
  }
  throw new RecoveryServiceError(503, RECOVERY_UNAVAILABLE_MESSAGE);
}

function computeOtpDigest(userId: string, role: Role, otp: string): string {
  return crypto
    .createHmac('sha256', getHmacKey())
    .update(`${userId}:${role}:${otp}`)
    .digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

async function normalizeResponseTiming(startedAtMs: number): Promise<void> {
  const elapsed = Date.now() - startedAtMs;
  const targetMs = process.env.NODE_ENV === 'test' ? 10 : 120;
  if (elapsed < targetMs) {
    await new Promise((resolve) => setTimeout(resolve, targetMs - elapsed));
  }
}

async function resolveRecipientDisplayName(userId: string, role: Role): Promise<string> {
  if (role === Role.EMPLOYEE) {
    const p = await prisma.employeeProfile.findUnique({
      where: { userId },
      select: { fullName: true },
    });
    return p?.fullName || 'Employee';
  }
  if (role === Role.MANAGER) {
    const p = await prisma.managerProfile.findUnique({
      where: { userId },
      select: { fullName: true },
    });
    return p?.fullName || 'Manager';
  }
  const p = await prisma.adminProfile.findUnique({
    where: { userId },
    select: { fullName: true },
  });
  return p?.fullName || 'Administrator';
}

async function recordOtpEvent(params: {
  userId?: string | null;
  email: string;
  role: Role;
  eventType: 'REQUESTED' | 'EMAIL_SENT' | 'EMAIL_FAILED' | 'VERIFIED' | 'VERIFY_FAILED' | 'BLOCKED';
  ipAddress?: string;
  reason?: string;
}) {
  try {
    await prisma.otpUsageEvent.create({
      data: {
        userId: params.userId ?? null,
        email: params.email,
        role: params.role,
        eventType: params.eventType,
        ipAddress: params.ipAddress || null,
        reason: params.reason || null,
      },
    });
  } catch {
    // Non-blocking telemetry
  }
}

function durationToMs(value: number, unit: string): number {
  switch (unit) {
    case 'minutes':
      return value * 60 * 1000;
    case 'hours':
      return value * 3600 * 1000;
    case 'days':
      return value * 86400 * 1000;
    case 'weeks':
      return value * 7 * 86400 * 1000;
    case 'months':
      return value * 30 * 86400 * 1000;
    default:
      return value * 3600 * 1000;
  }
}

async function loadLiveOtpPolicy() {
  const [s, explicitEnabledRow] = await Promise.all([
    getAllSettingsMap(),
    prisma.systemSetting.findUnique({ where: { key: 'EMAIL_PASSWORD_RESET_ENABLED' } }),
  ]);
  const expiryVal = Math.max(1, Number(s.OTP_EXPIRY_VALUE || env.otpExpiryMinutes) || env.otpExpiryMinutes);
  const expirySeconds =
    s.OTP_EXPIRY_UNIT === 'seconds' ? expiryVal : expiryVal * 60;
  const cooldownVal = Math.max(
    10,
    Number(s.OTP_RESEND_COOLDOWN_VALUE || env.otpResendCooldownSeconds) || env.otpResendCooldownSeconds
  );
  const cooldownSeconds =
    s.OTP_RESEND_COOLDOWN_UNIT === 'minutes' ? cooldownVal * 60 : cooldownVal;
  const maxAttemptsPerCode = Math.min(
    10,
    Math.max(1, Number(s.OTP_MAX_ATTEMPTS_PER_CODE || env.otpMaxAttempts) || env.otpMaxAttempts)
  );
  const lockoutMinutes = Math.max(1, Number(s.OTP_LOCKOUT_DURATION_MINUTES || 15) || 15);
  const enabled = explicitEnabledRow
    ? explicitEnabledRow.value === 'true'
    : env.passwordResetEnabled;

  return {
    settings: s,
    enabled,
    senderFrom: s.EMAIL_SENDER_ADDRESS || env.emailFrom || undefined,
    expirySeconds,
    expiryMinutes: Math.max(1, Math.ceil(expirySeconds / 60)),
    cooldownSeconds,
    maxAttemptsPerCode,
    lockoutMinutes,
  };
}

function getPeriodStartsKolkata(now = new Date()) {
  const todayISO = getTodayKolkataISO(now);
  const todayDate = parseDateISO(todayISO);
  const istOffsetMs = 5.5 * 3600 * 1000;
  const dayStart = new Date(todayDate.getTime() - istOffsetMs);
  const dayOfWeek = todayDate.getUTCDay();
  const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = new Date(dayStart.getTime() - diffToMon * 86400 * 1000);
  const monthStart = new Date(
    Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), 1) - istOffsetMs
  );
  const yearStart = new Date(Date.UTC(todayDate.getUTCFullYear(), 0, 1) - istOffsetMs);
  return { dayStart, weekStart, monthStart, yearStart, todayISO };
}

export async function requestOrResendPasswordResetOtp(params: {
  email: string;
  portal: RecoveryPortal;
  ipAddress?: string;
  isResend: boolean;
}): Promise<{ message: string; cooldownSeconds: number; expiryMinutes: number }> {
  const startedAt = Date.now();
  const policy = await loadLiveOtpPolicy();
  if (!policy.enabled || (!isPasswordRecoveryConfigured() && process.env.NODE_ENV !== 'test')) {
    throw new RecoveryServiceError(503, RECOVERY_UNAVAILABLE_MESSAGE);
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const role = PORTAL_ROLE_MAP[params.portal];
  const now = new Date();
  const windowStart = new Date(now.getTime() - 15 * 60 * 1000);

  await recordOtpEvent({
    email: normalizedEmail,
    role,
    eventType: 'REQUESTED',
    ipAddress: params.ipAddress,
  });

  // Mandatory DB-backed per-email+role rate limit across all instances (max 5 requests per 15 minutes)
  const recentCount = await prisma.passwordResetChallenge.count({
    where: {
      email: normalizedEmail,
      role,
      createdAt: { gte: windowStart },
    },
  });
  if (recentCount >= 5) {
    await recordOtpEvent({
      email: normalizedEmail,
      role,
      eventType: 'BLOCKED',
      ipAddress: params.ipAddress,
      reason: 'Mandatory 15-minute abuse guard exceeded',
    });
    throw new RecoveryServiceError(
      429,
      'Too many verification code requests. Please try again in 15 minutes.'
    );
  }

  // Mandatory IP-based rate limit (max 20 OTP requests per 15 minutes per IP)
  if (params.ipAddress) {
    const ipRecentCount = await prisma.otpUsageEvent.count({
      where: {
        ipAddress: params.ipAddress,
        eventType: 'REQUESTED',
        createdAt: { gte: windowStart },
      },
    });
    if (ipRecentCount > 20) {
      await recordOtpEvent({
        email: normalizedEmail,
        role,
        eventType: 'BLOCKED',
        ipAddress: params.ipAddress,
        reason: 'IP rate limit exceeded',
      });
      throw new RecoveryServiceError(
        429,
        'Too many verification requests from this network. Please try again shortly.'
      );
    }
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      email: true,
      role: true,
      accountStatus: true,
      deletedAt: true,
      employeeProfile: {
        select: {
          id: true,
          otpPolicy: true,
        },
      },
    },
  });

  const isEligible =
    Boolean(user) &&
    user!.role === role &&
    !user!.deletedAt &&
    user!.accountStatus === AccountStatus.ACTIVE;

  if (!isEligible || !user) {
    // Perform dummy HMAC to keep timing uniform and prevent account enumeration
    computeOtpDigest('nonexistent-user', role, '000000');
    await normalizeResponseTiming(startedAt);
    return {
      message: GENERIC_OTP_SENT_MESSAGE,
      cooldownSeconds: policy.cooldownSeconds,
      expiryMinutes: policy.expiryMinutes,
    };
  }

  // Check employee temporary lockout
  const empPolicy = user.employeeProfile?.otpPolicy ?? null;
  if (empPolicy?.lockedUntil && empPolicy.lockedUntil > now) {
    await recordOtpEvent({
      userId: user.id,
      email: normalizedEmail,
      role,
      eventType: 'BLOCKED',
      ipAddress: params.ipAddress,
      reason: 'Employee temporary OTP lockout active',
    });
    throw new RecoveryServiceError(
      429,
      'Verification is temporarily locked due to repeated failed attempts. Please try again later or contact your administrator.'
    );
  }

  // Enforce optional configured limits (Org-level & Employee-level)
  const { dayStart, weekStart, monthStart, yearStart, todayISO } = getPeriodStartsKolkata(now);
  const s = policy.settings;

  const checkLimit = async (
    enabled: boolean,
    limitVal: number,
    since: Date | null,
    label: string,
    until?: Date | null
  ) => {
    if (!enabled || !Number.isFinite(limitVal) || limitVal <= 0) return;
    const count = await prisma.passwordResetChallenge.count({
      where: {
        userId: user.id,
        role,
        createdAt: {
          ...(since ? { gte: since } : {}),
          ...(until ? { lte: until } : {}),
        },
      },
    });
    if (count >= limitVal) {
      await recordOtpEvent({
        userId: user.id,
        email: normalizedEmail,
        role,
        eventType: 'BLOCKED',
        ipAddress: params.ipAddress,
        reason: `${label} limit (${limitVal}) reached`,
      });
      throw new RecoveryServiceError(
        429,
        `Verification code ${label} limit reached. Please try again later.`
      );
    }
  };

  // Hourly
  const hourAgo = new Date(now.getTime() - 3600 * 1000);
  if (empPolicy?.customHourlyLimitEnabled && empPolicy.customHourlyLimit) {
    await checkLimit(true, empPolicy.customHourlyLimit, hourAgo, 'employee hourly');
  } else {
    await checkLimit(s.OTP_LIMIT_HOURLY_ENABLED === 'true', Number(s.OTP_LIMIT_HOURLY), hourAgo, 'hourly');
  }

  // Daily
  if (empPolicy?.customDailyLimitEnabled && empPolicy.customDailyLimit) {
    await checkLimit(true, empPolicy.customDailyLimit, dayStart, 'employee daily');
  } else {
    await checkLimit(s.OTP_LIMIT_DAILY_ENABLED === 'true', Number(s.OTP_LIMIT_DAILY), dayStart, 'daily');
  }

  // Weekly
  await checkLimit(s.OTP_LIMIT_WEEKLY_ENABLED === 'true', Number(s.OTP_LIMIT_WEEKLY), weekStart, 'weekly');

  // Monthly
  if (empPolicy?.customMonthlyLimitEnabled && empPolicy.customMonthlyLimit) {
    await checkLimit(true, empPolicy.customMonthlyLimit, monthStart, 'employee monthly');
  } else {
    await checkLimit(s.OTP_LIMIT_MONTHLY_ENABLED === 'true', Number(s.OTP_LIMIT_MONTHLY), monthStart, 'monthly');
  }

  // Yearly & All-Time
  await checkLimit(s.OTP_LIMIT_YEARLY_ENABLED === 'true', Number(s.OTP_LIMIT_YEARLY), yearStart, 'yearly');
  await checkLimit(s.OTP_LIMIT_ALL_TIME_ENABLED === 'true', Number(s.OTP_LIMIT_ALL_TIME), null, 'all-time');

  // Custom Duration
  if (s.OTP_LIMIT_CUSTOM_DURATION_ENABLED === 'true') {
    const durMs = durationToMs(
      Number(s.OTP_LIMIT_CUSTOM_DURATION_VALUE || 12),
      s.OTP_LIMIT_CUSTOM_DURATION_UNIT || 'hours'
    );
    await checkLimit(
      true,
      Number(s.OTP_LIMIT_CUSTOM_DURATION_MAX || 20),
      new Date(now.getTime() - durMs),
      'custom window'
    );
  }

  // Custom Date Range
  if (
    s.OTP_LIMIT_CUSTOM_RANGE_ENABLED === 'true' &&
    s.OTP_LIMIT_CUSTOM_RANGE_START &&
    s.OTP_LIMIT_CUSTOM_RANGE_END &&
    todayISO >= s.OTP_LIMIT_CUSTOM_RANGE_START &&
    todayISO <= s.OTP_LIMIT_CUSTOM_RANGE_END
  ) {
    const rangeStart = new Date(parseDateISO(s.OTP_LIMIT_CUSTOM_RANGE_START).getTime() - 5.5 * 3600 * 1000);
    const rangeEnd = new Date(parseDateISO(s.OTP_LIMIT_CUSTOM_RANGE_END).getTime() + 18.5 * 3600 * 1000);
    await checkLimit(true, Number(s.OTP_LIMIT_CUSTOM_RANGE_MAX || 50), rangeStart, 'custom date range', rangeEnd);
  }

  // Enforce resend cooldown on active challenge
  const latestChallenge = await prisma.passwordResetChallenge.findFirst({
    where: {
      userId: user.id,
      role,
      usedAt: null,
      invalidatedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (params.isResend && latestChallenge) {
    const elapsedSec = Math.floor((now.getTime() - latestChallenge.lastSentAt.getTime()) / 1000);
    if (elapsedSec < policy.cooldownSeconds) {
      const retryAfterSeconds = policy.cooldownSeconds - elapsedSec;
      throw new RecoveryServiceError(
        429,
        `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
        { retryAfterSeconds }
      );
    }
  }

  const otp = generateSixDigitOtp();
  const otpDigest = computeOtpDigest(user.id, role, otp);
  const expiresAt = new Date(now.getTime() + policy.expirySeconds * 1000);

  const challenge = await prisma.$transaction(async (tx) => {
    await tx.passwordResetChallenge.updateMany({
      where: {
        userId: user.id,
        role,
        usedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });

    return tx.passwordResetChallenge.create({
      data: {
        userId: user.id,
        role,
        email: normalizedEmail,
        otpDigest,
        expiresAt,
        resendCount: params.isResend && latestChallenge ? latestChallenge.resendCount + 1 : 0,
        lastSentAt: now,
        requestedIp: params.ipAddress || null,
      },
    });
  });

  const recipientName = await resolveRecipientDisplayName(user.id, role);
  const emailContent = buildPasswordResetOtpEmail({
    recipientName,
    otp,
    expiryMinutes: policy.expiryMinutes,
    portalLabel: PORTAL_LABEL_MAP[params.portal],
  });

  try {
    await sendTransactionalEmail({
      to: user.email,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
      from: policy.senderFrom,
    });
    await recordOtpEvent({
      userId: user.id,
      email: normalizedEmail,
      role,
      eventType: 'EMAIL_SENT',
      ipAddress: params.ipAddress,
    });
  } catch {
    await recordOtpEvent({
      userId: user.id,
      email: normalizedEmail,
      role,
      eventType: 'EMAIL_FAILED',
      ipAddress: params.ipAddress,
      reason: 'Email provider delivery failed',
    });
    await prisma.passwordResetChallenge.update({
      where: { id: challenge.id },
      data: { invalidatedAt: new Date() },
    });
    throw new RecoveryServiceError(503, RECOVERY_UNAVAILABLE_MESSAGE);
  }

  await recordAuditLog({
    performedBy: user.id,
    action: params.isResend ? 'PASSWORD_RESET_OTP_RESENT' : 'PASSWORD_RESET_OTP_REQUESTED',
    entityType: 'USER',
    entityId: user.id,
    newValue: { portal: params.portal },
    ipAddress: params.ipAddress,
  });

  await normalizeResponseTiming(startedAt);
  return {
    message: GENERIC_OTP_SENT_MESSAGE,
    cooldownSeconds: policy.cooldownSeconds,
    expiryMinutes: policy.expiryMinutes,
  };
}

export async function verifyPasswordResetOtp(params: {
  email: string;
  portal: RecoveryPortal;
  otp: string;
  ipAddress?: string;
}): Promise<{ message: string; resetToken: string; expiresInSeconds: number }> {
  const policy = await loadLiveOtpPolicy();
  if (!policy.enabled || (!isPasswordRecoveryConfigured() && process.env.NODE_ENV !== 'test')) {
    throw new RecoveryServiceError(503, RECOVERY_UNAVAILABLE_MESSAGE);
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const role = PORTAL_ROLE_MAP[params.portal];
  const now = new Date();

  const challenge = await prisma.passwordResetChallenge.findFirst({
    where: {
      email: normalizedEmail,
      role,
      usedAt: null,
      invalidatedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    include: {
      user: {
        select: {
          id: true,
          role: true,
          accountStatus: true,
          deletedAt: true,
          employeeProfile: { select: { id: true, otpPolicy: true } },
        },
      },
    },
  });

  if (
    !challenge ||
    challenge.verifiedAt ||
    challenge.expiresAt <= now ||
    !challenge.user ||
    challenge.user.role !== role ||
    challenge.user.deletedAt ||
    challenge.user.accountStatus !== AccountStatus.ACTIVE
  ) {
    throw new RecoveryServiceError(
      400,
      'Verification code is invalid or expired. Please request a new code.'
    );
  }

  if (challenge.user.employeeProfile?.otpPolicy?.lockedUntil && challenge.user.employeeProfile.otpPolicy.lockedUntil > now) {
    throw new RecoveryServiceError(
      429,
      'Verification is temporarily locked due to repeated failed attempts. Please try again later.'
    );
  }

  if (challenge.attemptCount >= policy.maxAttemptsPerCode) {
    await prisma.passwordResetChallenge.update({
      where: { id: challenge.id },
      data: { invalidatedAt: now },
    });
    throw new RecoveryServiceError(
      429,
      'Maximum verification attempts exceeded. Please request a new verification code.'
    );
  }

  const expectedDigest = computeOtpDigest(challenge.userId, role, params.otp.trim());
  const isMatch = constantTimeHexEqual(expectedDigest, challenge.otpDigest);

  if (!isMatch) {
    const nextAttempts = challenge.attemptCount + 1;
    const exhausted = nextAttempts >= policy.maxAttemptsPerCode;
    await prisma.passwordResetChallenge.update({
      where: { id: challenge.id },
      data: {
        attemptCount: nextAttempts,
        ...(exhausted ? { invalidatedAt: now } : {}),
      },
    });

    await recordOtpEvent({
      userId: challenge.userId,
      email: normalizedEmail,
      role,
      eventType: 'VERIFY_FAILED',
      ipAddress: params.ipAddress,
    });

    // Check failed verification limits (daily, monthly, all-time) -> temporary lockout
    const s = policy.settings;
    const { dayStart, monthStart } = getPeriodStartsKolkata(now);
    const empProfileId = challenge.user.employeeProfile?.id;
    if (empProfileId) {
      let shouldLock = false;
      let lockReason = '';
      if (s.OTP_FAIL_DAILY_ENABLED === 'true') {
        const cnt = await prisma.otpUsageEvent.count({
          where: { userId: challenge.userId, eventType: 'VERIFY_FAILED', createdAt: { gte: dayStart } },
        });
        if (cnt >= Number(s.OTP_FAIL_DAILY || 10)) {
          shouldLock = true;
          lockReason = `Daily failed OTP limit (${s.OTP_FAIL_DAILY}) exceeded`;
        }
      }
      if (!shouldLock && s.OTP_FAIL_MONTHLY_ENABLED === 'true') {
        const cnt = await prisma.otpUsageEvent.count({
          where: { userId: challenge.userId, eventType: 'VERIFY_FAILED', createdAt: { gte: monthStart } },
        });
        if (cnt >= Number(s.OTP_FAIL_MONTHLY || 50)) {
          shouldLock = true;
          lockReason = `Monthly failed OTP limit (${s.OTP_FAIL_MONTHLY}) exceeded`;
        }
      }
      if (!shouldLock && s.OTP_FAIL_ALL_TIME_ENABLED === 'true') {
        const cnt = await prisma.otpUsageEvent.count({
          where: { userId: challenge.userId, eventType: 'VERIFY_FAILED' },
        });
        if (cnt >= Number(s.OTP_FAIL_ALL_TIME || 200)) {
          shouldLock = true;
          lockReason = `All-time failed OTP limit (${s.OTP_FAIL_ALL_TIME}) exceeded`;
        }
      }
      if (shouldLock) {
        const lockedUntil = new Date(now.getTime() + policy.lockoutMinutes * 60 * 1000);
        await prisma.employeeOtpPolicy.upsert({
          where: { employeeId: empProfileId },
          update: { lockedUntil, lockReason },
          create: { employeeId: empProfileId, lockedUntil, lockReason },
        });
      }
    }

    await recordAuditLog({
      performedBy: challenge.userId,
      action: 'PASSWORD_RESET_OTP_FAILED',
      entityType: 'USER',
      entityId: challenge.userId,
      newValue: { portal: params.portal, attemptCount: nextAttempts },
      ipAddress: params.ipAddress,
    });

    if (exhausted) {
      throw new RecoveryServiceError(
        429,
        'Maximum verification attempts exceeded. Please request a new verification code.'
      );
    }

    throw new RecoveryServiceError(
      400,
      `Invalid verification code. ${policy.maxAttemptsPerCode - nextAttempts} attempt(s) remaining.`,
      { attemptsRemaining: policy.maxAttemptsPerCode - nextAttempts }
    );
  }

  const rawResetToken = generateRandomToken(32);
  const resetTokenDigest = hashToken(rawResetToken);
  const resetTokenExpiresAt = new Date(now.getTime() + 10 * 60 * 1000);

  const updated = await prisma.passwordResetChallenge.updateMany({
    where: {
      id: challenge.id,
      verifiedAt: null,
      usedAt: null,
      invalidatedAt: null,
    },
    data: {
      verifiedAt: now,
      resetTokenDigest,
      resetTokenExpiresAt,
    },
  });

  if (updated.count !== 1) {
    throw new RecoveryServiceError(
      400,
      'Verification code is invalid or expired. Please request a new code.'
    );
  }

  await recordOtpEvent({
    userId: challenge.userId,
    email: normalizedEmail,
    role,
    eventType: 'VERIFIED',
    ipAddress: params.ipAddress,
  });

  await recordAuditLog({
    performedBy: challenge.userId,
    action: 'PASSWORD_RESET_OTP_VERIFIED',
    entityType: 'USER',
    entityId: challenge.userId,
    newValue: { portal: params.portal },
    ipAddress: params.ipAddress,
  });

  return {
    message: 'OTP verified successfully.',
    resetToken: rawResetToken,
    expiresInSeconds: 600,
  };
}

export async function completePasswordResetWithToken(params: {
  resetToken: string;
  portal: RecoveryPortal;
  newPassword: string;
  ipAddress?: string;
}): Promise<{ message: string }> {
  const role = PORTAL_ROLE_MAP[params.portal];
  const now = new Date();
  const tokenDigest = hashToken(params.resetToken.trim());

  const challenge = await prisma.passwordResetChallenge.findUnique({
    where: { resetTokenDigest: tokenDigest },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          accountStatus: true,
          deletedAt: true,
        },
      },
    },
  });

  if (
    !challenge ||
    challenge.role !== role ||
    !challenge.verifiedAt ||
    challenge.usedAt ||
    challenge.invalidatedAt ||
    !challenge.resetTokenExpiresAt ||
    challenge.resetTokenExpiresAt <= now ||
    !challenge.user ||
    challenge.user.role !== role ||
    challenge.user.deletedAt ||
    challenge.user.accountStatus !== AccountStatus.ACTIVE
  ) {
    throw new RecoveryServiceError(
      400,
      'Password reset session is invalid or expired. Please verify a new OTP.'
    );
  }

  const passwordHash = await hashPassword(params.newPassword);

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetChallenge.updateMany({
      where: {
        id: challenge.id,
        usedAt: null,
        invalidatedAt: null,
        verifiedAt: { not: null },
      },
      data: { usedAt: now },
    });

    if (consumed.count !== 1) {
      throw new RecoveryServiceError(
        400,
        'Password reset token has already been used. Please request a new OTP.'
      );
    }

    await tx.passwordResetChallenge.updateMany({
      where: {
        userId: challenge.userId,
        role,
        id: { not: challenge.id },
        usedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });

    await tx.user.update({
      where: { id: challenge.userId },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        mustChangePassword: false,
      },
    });

    await tx.session.updateMany({
      where: { userId: challenge.userId, revokedAt: null },
      data: { revokedAt: now },
    });

    await createNotification({
      userId: challenge.userId,
      notificationType: 'PASSWORD_CHANGED',
      title: 'Password Reset Completed',
      message:
        'Your account password was successfully reset and all previous active sessions were signed out.',
      linkPath: PORTAL_LOGIN_PATH_MAP[params.portal],
      tx,
    });

    await recordAuditLog({
      performedBy: challenge.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'USER',
      entityId: challenge.userId,
      newValue: { portal: params.portal },
      ipAddress: params.ipAddress,
      tx,
    });
  });

  // Best-effort confirmation email after DB commit
  try {
    if (isPasswordRecoveryConfigured()) {
      const recipientName = await resolveRecipientDisplayName(challenge.userId, role);
      const resetAtLabel = new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(now);

      const confirmMail = buildPasswordResetConfirmationEmail({
        recipientName,
        portalLabel: PORTAL_LABEL_MAP[params.portal],
        resetAtLabel: `${resetAtLabel} IST`,
      });

      await sendTransactionalEmail({
        to: challenge.user.email,
        subject: confirmMail.subject,
        text: confirmMail.text,
        html: confirmMail.html,
      });
    }
  } catch {
    // Do not fail a committed password reset if post-commit confirmation email fails
  }

  return { message: 'Password reset successfully.' };
}
