import { Router } from 'express';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { AccountStatus, Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  authRateLimiter,
  clearSessionCookie,
  getClientIp,
  heartbeatRateLimiter,
  otpRateLimiter,
  requireAuth,
  requireRole,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  signSessionJwt,
} from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { sendMail } from '../services/mailer.js';
import { createNotification } from '../services/notifications.js';
import { publishPortalEvent } from '../services/realtime.js';
import { getNumericSetting, getSettingValue } from '../services/settingsService.js';
import {
  completePasswordResetWithToken,
  RecoveryServiceError,
  requestOrResendPasswordResetOtp,
  verifyPasswordResetOtp,
} from '../services/passwordRecovery.js';
import {
  decryptField,
  encryptField,
  generateRandomToken,
  generateRecoveryCodes,
  generateTotpSecret,
  hashToken,
  parseUserAgentSummary,
  verifyTotpCodeWithStep,
} from '../utils/crypto.js';

function decryptTotpSecret(stored: string): string {
  try {
    return decryptField(stored) || stored;
  } catch {
    return stored;
  }
}

interface StoredRecoveryCode {
  hash: string;
  usedAt: string | null;
}
import {
  changePasswordSchema,
  employeeSignupSchema,
  loginSchema,
  passwordPolicySchema,
} from '../utils/validators.js';

const router = Router();

function nextEmployeeCodeSuffix(seq: number): string {
  return `LCAP-EMP-${String(seq).padStart(4, '0')}`;
}

/**
 * POST /api/auth/employee/signup
 * Public self-registration is strictly scoped to Role.EMPLOYEE.
 */
router.post('/employee/signup', authRateLimiter, async (req, res, next) => {
  try {
    const allowReg = await getSettingValue('ALLOW_EMPLOYEE_REGISTRATION');
    if (allowReg === 'false') {
      res.status(403).json({ error: 'New employee registration is currently disabled by the administrator.' });
      return;
    }
    const idPrefix = (await getSettingValue('EMPLOYEE_ID_PREFIX')) || 'LCAP-EMP-';

    const parsed = employeeSignupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed.' });
      return;
    }

    const { fullName, email, password } = parsed.data;
    const minPwLen = await getNumericSetting('SECURITY_PASSWORD_MIN_LENGTH', 8);
    if (password.length < minPwLen) {
      res.status(400).json({ error: `Password must be at least ${minPwLen} characters long.` });
      return;
    }

    if (env.adminEmail && email === env.adminEmail) {
      res.status(403).json({ error: 'This email address is reserved.' });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const rawVerifyToken = generateRandomToken(32);
    const verifyTokenHash = hashToken(rawVerifyToken);

    const createdUser = await prisma.$transaction(async (tx) => {
      const count = await tx.employeeProfile.count();
      const baseCode = nextEmployeeCodeSuffix(count + 1);
      const employeeCode = idPrefix !== 'LCAP-EMP-' ? baseCode.replace(/^LCAP-EMP-/, idPrefix) : baseCode;

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: Role.EMPLOYEE,
          accountStatus: AccountStatus.PENDING_VERIFICATION,
        },
      });

      await tx.employeeProfile.create({
        data: {
          userId: user.id,
          employeeCode,
          fullName,
          profileCompletionPercent: 15,
        },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash: verifyTokenHash,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      await recordAuditLog({
        performedBy: user.id,
        action: 'EMPLOYEE_SIGNUP',
        entityType: 'USER',
        entityId: user.id,
        newValue: { email, role: 'EMPLOYEE', accountStatus: 'PENDING_VERIFICATION' },
        ipAddress: req.ip,
        tx,
      });

      return user;
    });

    const verifyUrl = `${env.appUrl}/verify-email?token=${rawVerifyToken}`;
    const mailResult = await sendMail({
      to: email,
      subject: 'Verify your LCAPTECH Employee Account',
      text: `Welcome to LCAPTECH, ${fullName}.\n\nPlease verify your email address by opening this link:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    });

    res.status(201).json({
      message:
        'Registration successful. Please verify your email address before logging in.',
      userId: createdUser.id,
      ...(env.isProduction || mailResult.delivered ? {} : { devVerificationToken: rawVerifyToken }),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/verify-email
 */
router.post('/verify-email', authRateLimiter, async (req, res, next) => {
  try {
    const rawToken = String(req.body?.token || '').trim();
    if (!rawToken) {
      res.status(400).json({ error: 'Verification token is required.' });
      return;
    }

    const tokenHash = hashToken(rawToken);
    const tokenRecord = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { employeeProfile: true } } },
    });

    if (!tokenRecord || tokenRecord.usedAt || tokenRecord.expiresAt <= new Date()) {
      res.status(400).json({ error: 'Verification token is invalid or has expired.' });
      return;
    }

    const requireAdminApproval = (await getSettingValue('REQUIRE_ADMIN_EMPLOYEE_ACTIVATION')) !== 'false';
    const verifySession = await prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: new Date() },
      });

      const nextStatus =
        tokenRecord.user.accountStatus === AccountStatus.PENDING_VERIFICATION
          ? requireAdminApproval
            ? AccountStatus.PENDING_ADMIN_ACTIVATION
            : AccountStatus.ACTIVE
          : tokenRecord.user.accountStatus;

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: {
          emailVerifiedAt: new Date(),
          accountStatus: nextStatus,
        },
      });

      const admins = await tx.user.findMany({
        where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
        select: { id: true },
      });

      for (const admin of admins) {
        await createNotification({
          userId: admin.id,
          notificationType: 'NEW_EMPLOYEE_REGISTRATION',
          title: 'New Employee Verified Email',
          message: `${tokenRecord.user.employeeProfile?.fullName || tokenRecord.user.email} verified their email and is awaiting admin approval.`,
          relatedRecordId: tokenRecord.user.employeeProfile?.id || tokenRecord.userId,
          linkPath: '/admin/dashboard?tab=employees',
          tx,
        });
      }

      await recordAuditLog({
        performedBy: tokenRecord.userId,
        action: 'EMAIL_VERIFIED',
        entityType: 'USER',
        entityId: tokenRecord.userId,
        newValue: { emailVerified: true, accountStatus: nextStatus },
        ipAddress: req.ip,
        tx,
      });

      const rawPlaceholder = generateRandomToken(32);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const createdSess = await tx.session.create({
        data: {
          userId: tokenRecord.userId,
          tokenHash: hashToken(rawPlaceholder),
          rememberMe: false,
          expiresAt,
          userAgent: req.get('user-agent') || null,
          ipAddress: req.ip || null,
        },
      });
      const jwtToken = signSessionJwt(createdSess.id, tokenRecord.userId, false);
      await tx.session.update({
        where: { id: createdSess.id },
        data: { tokenHash: hashToken(jwtToken) },
      });

      return { nextStatus, jwtToken };
    });

    setSessionCookie(res, verifySession.jwtToken, false);

    res.json({
      message:
        'Email verified successfully. Redirecting to mandatory profile completion...',
      redirectTo: '/employee/dashboard?tab=profile',
      user: {
        userId: tokenRecord.userId,
        email: tokenRecord.user.email,
        role: tokenRecord.user.role,
        accountStatus: verifySession.nextStatus,
        fullName: tokenRecord.user.employeeProfile?.fullName || tokenRecord.user.email,
        mustChangePassword: tokenRecord.user.mustChangePassword,
        profileCompletionPercent: tokenRecord.user.employeeProfile?.profileCompletionPercent ?? 15,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/manager/accept-invite
 * Activates a newly invited manager account using one-time token & custom password.
 */
router.post('/manager/accept-invite', authRateLimiter, async (req, res, next) => {
  try {
    const rawToken = String(req.body?.token || '').trim();
    const parsedPassword = passwordPolicySchema.safeParse(req.body?.newPassword);
    if (!rawToken || !parsedPassword.success) {
      res.status(400).json({
        error: parsedPassword.success
          ? 'Activation token is required.'
          : parsedPassword.error.issues[0]?.message,
      });
      return;
    }

    const tokenHash = hashToken(rawToken);
    const invite = await prisma.managerInviteToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!invite || invite.usedAt || invite.expiresAt <= new Date()) {
      res.status(400).json({ error: 'Activation link is invalid or expired.' });
      return;
    }

    if (invite.user.role !== Role.MANAGER) {
      res.status(403).json({ error: 'Invalid invitation role.' });
      return;
    }

    const passwordHash = await hashPassword(parsedPassword.data);
    await prisma.$transaction(async (tx) => {
      await tx.managerInviteToken.update({
        where: { id: invite.id },
        data: { usedAt: new Date() },
      });

      await tx.user.update({
        where: { id: invite.userId },
        data: {
          passwordHash,
          emailVerifiedAt: new Date(),
          accountStatus: AccountStatus.ACTIVE,
          mustChangePassword: false,
        },
      });

      await recordAuditLog({
        performedBy: invite.userId,
        action: 'MANAGER_INVITE_ACCEPTED',
        entityType: 'USER',
        entityId: invite.userId,
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Manager account activated successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/login
 * Enforces role-isolated login portals, password validation, Admin email allowlist,
 * Admin 2FA TOTP (if enabled), and brute-force lockout protection.
 */
router.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login input.' });
      return;
    }

    const { email, password, rememberMe, totpCode } = parsed.data;
    const expectedRole = req.body?.expectedRole as Role | undefined;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        adminProfile: {
          select: { id: true, adminCode: true, fullName: true, designation: true, isSuperAdmin: true },
        },
        employeeProfile: {
          select: { id: true, fullName: true, profileCompletionPercent: true },
        },
        managerProfile: { select: { id: true, fullName: true } },
      },
    });

    const clientIp = getClientIp(req);
    const uaSummary = parseUserAgentSummary(req.get('user-agent'));

    if (!user || user.deletedAt !== null) {
      await prisma.loginActivity
        .create({
          data: {
            email,
            role: expectedRole || Role.EMPLOYEE,
            status: 'FAILED',
            ipAddress: clientIp,
            userAgent: req.get('user-agent') || null,
            deviceName: uaSummary.deviceName,
            browser: uaSummary.browser,
            os: uaSummary.os,
            failureReason: 'Invalid email or password',
            isSuspicious: false,
          },
        })
        .catch(() => {});
      publishPortalEvent({ type: 'session.updated' });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    // Strict Admin authorization guard — fail closed if account lacks active ADMIN status or profile
    if (
      user.role === Role.ADMIN &&
      !(env.adminEmail && user.email === env.adminEmail) &&
      !user.adminProfile
    ) {
      await prisma.loginActivity
        .create({
          data: {
            userId: user.id,
            email: user.email,
            role: user.role,
            status: 'FAILED',
            ipAddress: clientIp,
            userAgent: req.get('user-agent') || null,
            deviceName: uaSummary.deviceName,
            browser: uaSummary.browser,
            os: uaSummary.os,
            failureReason: 'Administrator account not authorised',
            isSuspicious: true,
          },
        })
        .catch(() => {});
      publishPortalEvent({ type: 'session.updated', targetUserId: user.id });
      res.status(403).json({ error: 'This administrator account is not authorised.' });
      return;
    }

    // Role portal guard — never let one role log in via another role's portal
    if (expectedRole && user.role !== expectedRole) {
      await prisma.loginActivity
        .create({
          data: {
            userId: user.id,
            email: user.email,
            role: user.role,
            status: 'FAILED',
            ipAddress: clientIp,
            userAgent: req.get('user-agent') || null,
            deviceName: uaSummary.deviceName,
            browser: uaSummary.browser,
            os: uaSummary.os,
            failureReason: `Wrong portal (${expectedRole.toLowerCase()} login attempted)`,
            isSuspicious: false,
          },
        })
        .catch(() => {});
      publishPortalEvent({ type: 'session.updated', targetUserId: user.id });
      res.status(403).json({
        error: `Please sign in using the ${user.role.toLowerCase()} login portal.`,
      });
      return;
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000)
      );
      await prisma.loginActivity.create({
        data: {
          userId: user.id,
          email: user.email,
          role: user.role,
          status: 'LOCKED',
          ipAddress: clientIp,
          userAgent: req.get('user-agent') || null,
          deviceName: uaSummary.deviceName,
          browser: uaSummary.browser,
          os: uaSummary.os,
          failureReason: 'Account temporarily locked',
          isSuspicious: true,
        },
      });
      publishPortalEvent({ type: 'session.updated', targetUserId: user.id });
      res.status(423).json({
        error: `Account temporarily locked due to repeated failed attempts. Please try again in ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'} or contact your administrator.`,
        lockedUntil: user.lockedUntil,
        remainingMinutes,
      });
      return;
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
      const [maxFailedAttempts, lockoutMinutes] = await Promise.all([
        getNumericSetting('SECURITY_MAX_FAILED_ATTEMPTS', 5),
        getNumericSetting('SECURITY_LOCKOUT_MINUTES', 15),
      ]);
      const isExpiredLock = Boolean(user.lockedUntil && user.lockedUntil <= new Date());
      const nextAttempts = isExpiredLock ? 1 : user.failedLoginAttempts + 1;
      const lockedUntil =
        nextAttempts >= maxFailedAttempts
          ? new Date(Date.now() + lockoutMinutes * 60 * 1000)
          : null;
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: nextAttempts, lockedUntil },
        });
        await tx.loginActivity.create({
          data: {
            userId: user.id,
            email: user.email,
            role: user.role,
            status: lockedUntil ? 'LOCKED' : 'FAILED',
            ipAddress: clientIp,
            userAgent: req.get('user-agent') || null,
            deviceName: uaSummary.deviceName,
            browser: uaSummary.browser,
            os: uaSummary.os,
            failureReason: lockedUntil ? 'Max failed attempts reached (locked)' : 'Invalid password',
            isSuspicious: nextAttempts >= 3,
          },
        });
        await recordAuditLog({
          performedBy: user.id,
          action: lockedUntil ? 'ACCOUNT_LOCKED' : 'USER_LOGIN_FAILED',
          entityType: 'USER',
          entityId: user.id,
          newValue: { attempts: nextAttempts, locked: Boolean(lockedUntil) },
          ipAddress: clientIp,
          tx,
        });
      });
      publishPortalEvent({ type: 'session.updated', targetUserId: user.id });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.accountStatus === AccountStatus.PENDING_VERIFICATION) {
      await prisma.loginActivity
        .create({
          data: {
            userId: user.id,
            email: user.email,
            role: user.role,
            status: 'FAILED',
            ipAddress: clientIp,
            userAgent: req.get('user-agent') || null,
            deviceName: uaSummary.deviceName,
            browser: uaSummary.browser,
            os: uaSummary.os,
            failureReason: 'Email verification pending',
            isSuspicious: false,
          },
        })
        .catch(() => {});
      publishPortalEvent({ type: 'session.updated', targetUserId: user.id });
      res.status(403).json({
        error: 'Please verify your email address before signing in.',
      });
      return;
    }

    if (
      user.accountStatus === AccountStatus.REJECTED ||
      user.accountStatus === AccountStatus.SUSPENDED ||
      user.accountStatus === AccountStatus.INACTIVE ||
      user.accountStatus === AccountStatus.ARCHIVED
    ) {
      await prisma.loginActivity
        .create({
          data: {
            userId: user.id,
            email: user.email,
            role: user.role,
            status: 'FAILED',
            ipAddress: clientIp,
            userAgent: req.get('user-agent') || null,
            deviceName: uaSummary.deviceName,
            browser: uaSummary.browser,
            os: uaSummary.os,
            failureReason: `Account ${user.accountStatus.toLowerCase()}`,
            isSuspicious: false,
          },
        })
        .catch(() => {});
      publishPortalEvent({ type: 'session.updated', targetUserId: user.id });
      res.status(403).json({
        error:
          user.accountStatus === AccountStatus.REJECTED
            ? 'Your account application was rejected by the administrator.'
            : `Your account is ${user.accountStatus.toLowerCase()}. Contact your administrator.`,
      });
      return;
    }

    let nextTotpStep: string | undefined;
    let nextRecoveryCodes: StoredRecoveryCode[] | undefined;

    if (user.twoFactorEnabled) {
      if (!totpCode) {
        res.status(200).json({
          requiresTwoFactor: true,
          message: 'Enter the 6-digit authenticator verification code or a recovery code.',
        });
        return;
      }

      const plainSecret = user.twoFactorSecret ? decryptTotpSecret(user.twoFactorSecret) : '';
      const totpCheck = plainSecret ? verifyTotpCodeWithStep(plainSecret, totpCode) : { valid: false };

      if (totpCheck.valid && totpCheck.step) {
        if (user.twoFactorLastOtpStep === totpCheck.step) {
          res.status(401).json({
            error: 'This verification code has already been used. Please wait for the next 30-second code.',
          });
          return;
        }
        nextTotpStep = totpCheck.step;
      } else {
        // Check single-use recovery code
        const normalizedRecovery = totpCode.trim().toUpperCase();
        const recoveryHash = hashToken(normalizedRecovery);
        const existingCodes = Array.isArray(user.twoFactorRecoveryCodes)
          ? (user.twoFactorRecoveryCodes as unknown as StoredRecoveryCode[])
          : [];
        const matchIdx = existingCodes.findIndex(
          (c) => c.hash === recoveryHash && !c.usedAt
        );
        if (matchIdx === -1) {
          await prisma.loginActivity.create({
            data: {
              userId: user.id,
              email: user.email,
              role: user.role,
              status: 'FAILED',
            ipAddress: clientIp,
            userAgent: req.get('user-agent') || null,
            deviceName: uaSummary.deviceName,
            browser: uaSummary.browser,
            os: uaSummary.os,
            failureReason: 'Invalid 2FA code',
            isSuspicious: true,
          },
        });
        publishPortalEvent({ type: 'session.updated', targetUserId: user.id });
        res.status(401).json({ error: 'Invalid two-factor verification or recovery code.' });
        return;
      }
      nextRecoveryCodes = existingCodes.map((c, idx) =>
        idx === matchIdx ? { ...c, usedAt: new Date().toISOString() } : c
      );
    }
  }

  const priorSuccess = await prisma.loginActivity.findFirst({
    where: { userId: user.id, status: 'SUCCESS' },
    orderBy: { createdAt: 'desc' },
    select: { ipAddress: true },
  });
  const isNewDevice = Boolean(
    priorSuccess && clientIp && priorSuccess.ipAddress && priorSuccess.ipAddress !== clientIp
  );

  const rawSessionIdPlaceholder = generateRandomToken(32);
  const sessionTtlHours = await getNumericSetting('SESSION_TTL_HOURS', 24);
  const expiresAt = new Date(
    Date.now() + (rememberMe ? 30 * 24 : sessionTtlHours) * 60 * 60 * 1000
  );

  const session = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        ...(nextTotpStep ? { twoFactorLastOtpStep: nextTotpStep } : {}),
        ...(nextRecoveryCodes
          ? { twoFactorRecoveryCodes: nextRecoveryCodes as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });

    await tx.loginActivity.create({
      data: {
        userId: user.id,
        email: user.email,
        role: user.role,
        status: 'SUCCESS',
        ipAddress: clientIp,
        userAgent: req.get('user-agent') || null,
        deviceName: uaSummary.deviceName,
        browser: uaSummary.browser,
        os: uaSummary.os,
        isSuspicious: isNewDevice,
      },
    });

    const createdSession = await tx.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawSessionIdPlaceholder),
        rememberMe,
        expiresAt,
        userAgent: req.get('user-agent') || null,
        ipAddress: clientIp,
        sensitiveAccessVerifiedAt: new Date(),
      },
    });

    const jwtToken = signSessionJwt(createdSession.id, user.id, rememberMe);
    const updated = await tx.session.update({
      where: { id: createdSession.id },
      data: { tokenHash: hashToken(jwtToken) },
    });

    await recordAuditLog({
      performedBy: user.id,
      action: 'USER_LOGIN',
      entityType: 'SESSION',
      entityId: updated.id,
      ipAddress: clientIp,
      tx,
    });

    if (isNewDevice && user.role === Role.ADMIN) {
      const [inApp, emailAlert] = await Promise.all([
        getSettingValue('SEC_ALERT_NEW_DEVICE_INAPP'),
        getSettingValue('SEC_ALERT_NEW_DEVICE_EMAIL'),
      ]);
      if (inApp !== 'false') {
        await createNotification({
          userId: user.id,
          notificationType: 'NEW_DEVICE_LOGIN',
          title: 'New Device / IP Login Detected',
          message: `Admin sign-in detected from ${uaSummary.deviceName} (${uaSummary.browser}) at IP ${clientIp || 'unknown'}.`,
          ...(emailAlert !== 'false' ? { emailTo: user.email } : {}),
          tx,
        });
      }
    }

    return { session: updated, jwtToken };
  });

  publishPortalEvent({
    type: 'session.updated',
    targetUserId: user.id,
    entityId: session.session.id,
  });

  setSessionCookie(res, session.jwtToken, rememberMe);

    const isSuperAdmin =
      user.role === Role.ADMIN &&
      Boolean((env.adminEmail && user.email === env.adminEmail) || user.adminProfile?.isSuperAdmin);

    const fullName =
      user.adminProfile?.fullName ||
      user.employeeProfile?.fullName ||
      user.managerProfile?.fullName ||
      (user.role === Role.ADMIN ? 'System Administrator' : user.email);

    res.json({
      user: {
        userId: user.id,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
        fullName,
        isSuperAdmin,
        adminProfile: user.adminProfile ?? null,
        mustChangePassword: user.mustChangePassword,
        profileCompletionPercent: user.employeeProfile?.profileCompletionPercent ?? 100,
        twoFactorEnabled: user.twoFactorEnabled,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', async (req, res, next) => {
  try {
    const rawCookie = req.cookies?.lcap_session as string | undefined;
    if (rawCookie) {
      const tokenHash = hashToken(rawCookie);
      const activeSession = await prisma.session.findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, email: true, role: true } } },
      });
      if (activeSession && activeSession.revokedAt === null) {
        const clientIp = getClientIp(req);
        const ua = parseUserAgentSummary(activeSession.userAgent || req.get('user-agent'));
        await prisma.$transaction(async (tx) => {
          await tx.session.update({
            where: { id: activeSession.id },
            data: { revokedAt: new Date() },
          });
          await tx.loginActivity.create({
            data: {
              userId: activeSession.user.id,
              email: activeSession.user.email,
              role: activeSession.user.role,
              status: 'LOGGED_OUT',
              ipAddress: clientIp,
              userAgent: activeSession.userAgent || req.get('user-agent') || null,
              deviceName: ua.deviceName,
              browser: ua.browser,
              os: ua.os,
              failureReason: 'User signed out',
            },
          });
        });
        publishPortalEvent({
          type: 'session.updated',
          targetUserId: activeSession.userId,
          entityId: activeSession.id,
        });
      }
    }
    clearSessionCookie(res);
    res.json({ message: 'Signed out successfully.' });
  } catch (err) {
    next(err);
  }
});

const otpRequestSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  portal: z.enum(['employee', 'manager', 'admin']),
});

const otpVerifySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  portal: z.enum(['employee', 'manager', 'admin']),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Please enter the 6-digit numeric verification code.'),
});

const otpResetSchema = z
  .object({
    resetToken: z.string().trim().min(32, 'Invalid password reset session.'),
    portal: z.enum(['employee', 'manager', 'admin']),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

/**
 * POST /api/auth/forgot-password/request-otp
 */
router.post('/forgot-password/request-otp', otpRateLimiter, async (req, res, next) => {
  try {
    const parsed = otpRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email or portal.' });
      return;
    }

    const result = await requestOrResendPasswordResetOtp({
      email: parsed.data.email,
      portal: parsed.data.portal,
      ipAddress: req.ip,
      isResend: false,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof RecoveryServiceError) {
      res.status(err.statusCode).json({ error: err.message, ...(err.extra || {}) });
      return;
    }
    next(err);
  }
});

/**
 * POST /api/auth/forgot-password/resend-otp
 */
router.post('/forgot-password/resend-otp', otpRateLimiter, async (req, res, next) => {
  try {
    const parsed = otpRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email or portal.' });
      return;
    }

    const result = await requestOrResendPasswordResetOtp({
      email: parsed.data.email,
      portal: parsed.data.portal,
      ipAddress: req.ip,
      isResend: true,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof RecoveryServiceError) {
      res.status(err.statusCode).json({ error: err.message, ...(err.extra || {}) });
      return;
    }
    next(err);
  }
});

/**
 * POST /api/auth/forgot-password/verify-otp
 */
router.post('/forgot-password/verify-otp', otpRateLimiter, async (req, res, next) => {
  try {
    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid OTP input.' });
      return;
    }

    const result = await verifyPasswordResetOtp({
      email: parsed.data.email,
      portal: parsed.data.portal,
      otp: parsed.data.otp,
      ipAddress: req.ip,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof RecoveryServiceError) {
      res.status(err.statusCode).json({ error: err.message, ...(err.extra || {}) });
      return;
    }
    next(err);
  }
});

/**
 * POST /api/auth/forgot-password/reset
 */
router.post('/forgot-password/reset', otpRateLimiter, async (req, res, next) => {
  try {
    const parsed = otpResetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password reset input.' });
      return;
    }

    const result = await completePasswordResetWithToken({
      resetToken: parsed.data.resetToken,
      portal: parsed.data.portal,
      newPassword: parsed.data.newPassword,
      ipAddress: req.ip,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof RecoveryServiceError) {
      res.status(err.statusCode).json({ error: err.message, ...(err.extra || {}) });
      return;
    }
    next(err);
  }
});

/**
 * POST /api/auth/forgot-password
 */
router.post('/forgot-password', authRateLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Email address is required.' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (user && user.role === Role.MANAGER) {
      res.status(403).json({
        error: 'Please contact your administrator.',
      });
      return;
    }
    let devResetToken: string | undefined;

    if (user && !user.deletedAt && user.accountStatus !== AccountStatus.ARCHIVED) {
      const rawToken = generateRandomToken(32);
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      const resetUrl = `${env.appUrl}/reset-password?token=${rawToken}`;
      const mailRes = await sendMail({
        to: email,
        subject: 'LCAPTECH Password Reset Request',
        text: `A password reset was requested for your account.\n\nReset link (valid for 1 hour):\n${resetUrl}\n\nIf you did not request this, ignore this message.`,
      });
      if (!env.isProduction && !mailRes.delivered) {
        devResetToken = rawToken;
      }
    }

    res.json({
      message: 'If an account matches that email, a password reset link has been sent.',
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/reset-password
 */
router.post('/reset-password', authRateLimiter, async (req, res, next) => {
  try {
    const rawToken = String(req.body?.token || '').trim();
    const parsedPass = passwordPolicySchema.safeParse(req.body?.newPassword);

    if (!rawToken || !parsedPass.success) {
      res.status(400).json({
        error: parsedPass.success ? 'Reset token is required.' : parsedPass.error.issues[0]?.message,
      });
      return;
    }

    const tokenRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: { select: { role: true } } },
    });

    if (!tokenRecord || tokenRecord.usedAt || tokenRecord.expiresAt <= new Date()) {
      res.status(400).json({ error: 'Password reset token is invalid or expired.' });
      return;
    }

    if (tokenRecord.user.role === Role.MANAGER) {
      res.status(403).json({ error: 'Please contact your administrator.' });
      return;
    }

    const passwordHash = await hashPassword(parsedPass.data);

    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: new Date() },
      });

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
      });

      await tx.session.updateMany({
        where: { userId: tokenRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await createNotification({
        userId: tokenRecord.userId,
        notificationType: 'PASSWORD_CHANGED',
        title: 'Password Reset Completed',
        message: 'Your account password was successfully reset and previous sessions were signed out.',
        linkPath: '/employee/login',
        tx,
      });

      await recordAuditLog({
        performedBy: tokenRecord.userId,
        action: 'PASSWORD_RESET',
        entityType: 'USER',
        entityId: tokenRecord.userId,
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Password updated successfully. You may now sign in.' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/change-password
 * Validates current password server-side, updates hash, revokes other active sessions.
 */
router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
      return;
    }

    const auth = req.auth!;
    const { currentPassword, newPassword } = parsed.data;
    const minPwLen = await getNumericSetting('SECURITY_PASSWORD_MIN_LENGTH', 8);
    if (newPassword.length < minPwLen) {
      res.status(400).json({ error: `New password must be at least ${minPwLen} characters long.` });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: auth.userId } });

    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (user.role === Role.MANAGER) {
      res.status(403).json({
        error: 'Managers cannot change their own password. Please contact your administrator.',
      });
      return;
    }

    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    if (currentPassword === newPassword) {
      res.status(400).json({ error: 'New password must differ from current password.' });
      return;
    }

    const passwordHash = await hashPassword(newPassword);

    const [pwAlertInApp, pwAlertEmail] = await Promise.all([
      getSettingValue('SEC_ALERT_PASSWORD_CHANGED_INAPP'),
      getSettingValue('SEC_ALERT_PASSWORD_CHANGED_EMAIL'),
    ]);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          mustChangePassword: false,
          lastPasswordChangedAt: new Date(),
        },
      });

      // Invalidate all other active sessions cleanly
      await tx.session.updateMany({
        where: { userId: user.id, id: { not: auth.sessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      if (pwAlertInApp !== 'false') {
        await createNotification({
          userId: user.id,
          notificationType: 'PASSWORD_CHANGED',
          title: 'Password Changed Successfully',
          message: 'Your LCAPTECH portal password was changed and other active sessions were signed out.',
          ...(pwAlertEmail !== 'false' ? { emailTo: user.email } : {}),
          tx,
        });
      }

      await recordAuditLog({
        performedBy: user.id,
        action: 'PASSWORD_CHANGED',
        entityType: 'USER',
        entityId: user.id,
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Password Changed Successfully' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 */
router.get('/session', async (req, res, next) => {
  try {
    const rawCookie = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (!rawCookie) {
      res.json({ authenticated: false, user: null });
      return;
    }

    let decoded: { sid: string; uid: string };
    try {
      decoded = jwt.verify(rawCookie, env.jwtSecret) as { sid: string; uid: string };
    } catch {
      clearSessionCookie(res);
      res.json({ authenticated: false, user: null });
      return;
    }

    const tokenHash = hashToken(rawCookie);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            adminProfile: { select: { id: true, fullName: true, isSuperAdmin: true } },
            employeeProfile: {
              select: { id: true, fullName: true, profileCompletionPercent: true },
            },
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
      session.user.deletedAt !== null ||
      session.user.accountStatus === AccountStatus.SUSPENDED ||
      session.user.accountStatus === AccountStatus.ARCHIVED ||
      session.user.accountStatus === AccountStatus.INACTIVE ||
      session.user.accountStatus === AccountStatus.REJECTED
    ) {
      clearSessionCookie(res);
      res.json({ authenticated: false, user: null });
      return;
    }

    const unreadCount = await prisma.notification.count({
      where: { userId: session.userId, isRead: false },
    });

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

    res.json({
      authenticated: true,
      user: {
        userId: session.userId,
        email: session.user.email,
        role: session.user.role,
        accountStatus: session.user.accountStatus,
        sessionId: session.id,
        profileId:
          session.user.adminProfile?.id ||
          session.user.employeeProfile?.id ||
          session.user.managerProfile?.id,
        fullName,
        isSuperAdmin,
        mustChangePassword: Boolean(session.user.mustChangePassword),
        profileCompletionPercent: session.user.employeeProfile?.profileCompletionPercent ?? 100,
        twoFactorEnabled: Boolean(session.user.twoFactorEnabled),
        unreadNotifications: unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const [unreadCount, user] = await Promise.all([
      prisma.notification.count({
        where: { userId: auth.userId, isRead: false },
      }),
      prisma.user.findUnique({
        where: { id: auth.userId },
        select: {
          twoFactorEnabled: true,
          mustChangePassword: true,
          employeeProfile: { select: { profileCompletionPercent: true } },
        },
      }),
    ]);

    res.json({
      user: {
        ...auth,
        mustChangePassword: Boolean(user?.mustChangePassword),
        profileCompletionPercent: user?.employeeProfile?.profileCompletionPercent ?? 100,
        twoFactorEnabled: Boolean(user?.twoFactorEnabled),
        unreadNotifications: unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/session/heartbeat', heartbeatRateLimiter, requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const now = new Date();
    const updated = await prisma.session.updateMany({
      where: {
        id: auth.sessionId,
        userId: auth.userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { lastActiveAt: now },
    });

    if (updated.count === 0) {
      res.status(401).json({ error: 'Session is no longer active.' });
      return;
    }

    publishPortalEvent({
      type: 'session.updated',
      targetUserId: auth.userId,
      entityId: auth.sessionId,
    });

    res.json({ ok: true, lastActiveAt: now.toISOString(), serverTime: now.toISOString() });
  } catch (err) {
    next(err);
  }
});

/**
 * Admin Two-Factor Authentication Setup & Toggle
 */
router.post('/admin/2fa/setup', requireAuth, requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const secret = generateTotpSecret(20);
    const encryptedSecret = encryptField(secret);
    await prisma.user.update({
      where: { id: auth.userId },
      data: { twoFactorSecret: encryptedSecret },
    });

    const otpauthUrl = `otpauth://totp/LCAPTECH:${encodeURIComponent(auth.email)}?secret=${secret}&issuer=LCAPTECH`;
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
    res.json({ secret, otpauthUrl, qrCodeDataUrl });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/2fa/enable', requireAuth, requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const code = String(req.body?.code || '').trim();
    const user = await prisma.user.findUnique({ where: { id: auth.userId } });

    const plainSecret = user?.twoFactorSecret ? decryptTotpSecret(user.twoFactorSecret) : '';
    const check = plainSecret ? verifyTotpCodeWithStep(plainSecret, code) : { valid: false };
    if (!check.valid || !check.step) {
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }

    const recoveryCodes = generateRecoveryCodes(8);
    const storedCodes: StoredRecoveryCode[] = recoveryCodes.map((c) => ({
      hash: hashToken(c),
      usedAt: null,
    }));

    await prisma.user.update({
      where: { id: auth.userId },
      data: {
        twoFactorEnabled: true,
        twoFactorLastOtpStep: check.step,
        twoFactorRecoveryCodes: storedCodes as unknown as Prisma.InputJsonValue,
      },
    });
    await recordAuditLog({
      performedBy: auth.userId,
      action: 'ADMIN_2FA_ENABLED',
      entityType: 'USER',
      entityId: auth.userId,
      ipAddress: req.ip,
    });
    const [tfaInApp, tfaEmail] = await Promise.all([
      getSettingValue('SEC_ALERT_2FA_CHANGE_INAPP'),
      getSettingValue('SEC_ALERT_2FA_CHANGE_EMAIL'),
    ]);
    if (tfaInApp !== 'false') {
      await createNotification({
        userId: auth.userId,
        notificationType: 'TWO_FACTOR_ENABLED',
        title: 'Two-Factor Authentication Enabled',
        message: 'TOTP two-factor authentication has been activated on your Administrator account.',
        ...(tfaEmail !== 'false' ? { emailTo: auth.email } : {}),
      });
    }
    res.json({
      message: 'Two-factor authentication enabled successfully.',
      recoveryCodes,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/admin/2fa/recovery-codes/regenerate',
  requireAuth,
  requireRole(Role.ADMIN),
  async (req, res, next) => {
    try {
      const auth = req.auth!;
      const password = String(req.body?.password || '');
      if (!password) {
        res.status(400).json({ error: 'Administrator password confirmation is required.' });
        return;
      }
      const user = await prisma.user.findUnique({ where: { id: auth.userId } });
      if (!user || !user.twoFactorEnabled) {
        res.status(400).json({ error: 'Two-factor authentication must be enabled first.' });
        return;
      }
      const matches = await verifyPassword(password, user.passwordHash);
      if (!matches) {
        res.status(403).json({ error: 'Incorrect administrator password.' });
        return;
      }

      const recoveryCodes = generateRecoveryCodes(8);
      const storedCodes: StoredRecoveryCode[] = recoveryCodes.map((c) => ({
        hash: hashToken(c),
        usedAt: null,
      }));
      await prisma.user.update({
        where: { id: auth.userId },
        data: { twoFactorRecoveryCodes: storedCodes as unknown as Prisma.InputJsonValue },
      });
      await recordAuditLog({
        performedBy: auth.userId,
        action: 'ADMIN_2FA_RECOVERY_REGENERATED',
        entityType: 'USER',
        entityId: auth.userId,
        ipAddress: req.ip,
      });
      res.json({ message: 'New single-use recovery codes generated.', recoveryCodes });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/admin/2fa/disable', requireAuth, requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const password = String(req.body?.password || '');
    if (!password) {
      res.status(400).json({ error: 'Administrator password confirmation is required to disable 2FA.' });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: auth.userId } });
    const matches = user ? await verifyPassword(password, user.passwordHash) : false;
    if (!matches) {
      res.status(403).json({ error: 'Incorrect administrator password.' });
      return;
    }

    await prisma.user.update({
      where: { id: auth.userId },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorRecoveryCodes: Prisma.DbNull,
        twoFactorLastOtpStep: null,
      },
    });
    await recordAuditLog({
      performedBy: auth.userId,
      action: 'ADMIN_2FA_DISABLED',
      entityType: 'USER',
      entityId: auth.userId,
      ipAddress: req.ip,
    });
    const [tfaInApp, tfaEmail] = await Promise.all([
      getSettingValue('SEC_ALERT_2FA_CHANGE_INAPP'),
      getSettingValue('SEC_ALERT_2FA_CHANGE_EMAIL'),
    ]);
    if (tfaInApp !== 'false') {
      await createNotification({
        userId: auth.userId,
        notificationType: 'TWO_FACTOR_DISABLED',
        title: 'Two-Factor Authentication Disabled',
        message: 'TOTP two-factor authentication was disabled on your Administrator account.',
        ...(tfaEmail !== 'false' ? { emailTo: auth.email } : {}),
      });
    }
    res.json({ message: 'Two-factor authentication disabled.' });
  } catch (err) {
    next(err);
  }
});

export default router;

