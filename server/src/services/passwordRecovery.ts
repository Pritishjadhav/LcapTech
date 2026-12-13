import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { AccountStatus, Role } from '@prisma/client';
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

export async function requestOrResendPasswordResetOtp(params: {
  email: string;
  portal: RecoveryPortal;
  ipAddress?: string;
  isResend: boolean;
}): Promise<{ message: string; cooldownSeconds: number; expiryMinutes: number }> {
  const startedAt = Date.now();
  if (!isPasswordRecoveryConfigured()) {
    throw new RecoveryServiceError(503, RECOVERY_UNAVAILABLE_MESSAGE);
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const role = PORTAL_ROLE_MAP[params.portal];
  const now = new Date();
  const windowStart = new Date(now.getTime() - 15 * 60 * 1000);

  // DB-backed per-email+role rate limit across all instances (max 5 requests per 15 minutes)
  const recentCount = await prisma.passwordResetChallenge.count({
    where: {
      email: normalizedEmail,
      role,
      createdAt: { gte: windowStart },
    },
  });
  if (recentCount >= 5) {
    throw new RecoveryServiceError(
      429,
      'Too many verification code requests. Please try again in 15 minutes.'
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      email: true,
      role: true,
      accountStatus: true,
      deletedAt: true,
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
      cooldownSeconds: env.otpResendCooldownSeconds,
      expiryMinutes: env.otpExpiryMinutes,
    };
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
    if (elapsedSec < env.otpResendCooldownSeconds) {
      const retryAfterSeconds = env.otpResendCooldownSeconds - elapsedSec;
      throw new RecoveryServiceError(
        429,
        `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
        { retryAfterSeconds }
      );
    }
  }

  const otp = generateSixDigitOtp();
  const otpDigest = computeOtpDigest(user.id, role, otp);
  const expiresAt = new Date(now.getTime() + env.otpExpiryMinutes * 60 * 1000);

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
    expiryMinutes: env.otpExpiryMinutes,
    portalLabel: PORTAL_LABEL_MAP[params.portal],
  });

  try {
    await sendTransactionalEmail({
      to: user.email,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
    });
  } catch {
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
    cooldownSeconds: env.otpResendCooldownSeconds,
    expiryMinutes: env.otpExpiryMinutes,
  };
}

export async function verifyPasswordResetOtp(params: {
  email: string;
  portal: RecoveryPortal;
  otp: string;
  ipAddress?: string;
}): Promise<{ message: string; resetToken: string; expiresInSeconds: number }> {
  if (!isPasswordRecoveryConfigured()) {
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
        select: { id: true, role: true, accountStatus: true, deletedAt: true },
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

  if (challenge.attemptCount >= env.otpMaxAttempts) {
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
    const exhausted = nextAttempts >= env.otpMaxAttempts;
    await prisma.passwordResetChallenge.update({
      where: { id: challenge.id },
      data: {
        attemptCount: nextAttempts,
        ...(exhausted ? { invalidatedAt: now } : {}),
      },
    });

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
      `Invalid verification code. ${env.otpMaxAttempts - nextAttempts} attempt(s) remaining.`,
      { attemptsRemaining: env.otpMaxAttempts - nextAttempts }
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

  const passwordHash = await bcrypt.hash(params.newPassword, 12);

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
