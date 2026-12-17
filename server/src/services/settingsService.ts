import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { formatDateISO, getTodayKolkataISO, parseDateISO, resolveDateRange } from '../utils/dates.js';
import { isPasswordRecoveryConfigured, isResendConfigured } from './mailer.js';

export const DEFAULT_SETTINGS: Record<string, string> = {
  // 1. General Organisation
  COMPANY_NAME: 'LCAPTECH',
  ORG_LOGO_URL: '',
  ORG_EMAIL: '',
  ORG_PHONE: '',
  ORG_WEBSITE: 'https://lcaptech-production.up.railway.app',
  ORG_ADDRESS: 'Office No. 237, The Capital, Pune - Solapur Road, Hadapsar, Pune, Maharashtra 411028',
  COMPANY_TIMEZONE: 'Asia/Kolkata',
  CURRENCY: 'INR',
  DATE_FORMAT: 'YYYY-MM-DD',
  FINANCIAL_YEAR_START_MONTH: '4',

  // 2. Employee Management
  ALLOW_EMPLOYEE_REGISTRATION: 'true',
  REQUIRE_ADMIN_EMPLOYEE_ACTIVATION: 'true',
  AUTO_GENERATE_EMPLOYEE_ID: 'true',
  EMPLOYEE_ID_PREFIX: 'LCAP-EMP-',
  EMPLOYEE_ID_FORMAT: '{PREFIX}{SEQ:4}',
  ALLOW_EMPLOYEE_PROFILE_EDIT: 'true',
  ALLOW_EMPLOYEE_PHOTO_UPLOAD: 'true',

  // 3. Work & Attendance
  WORK_STANDARD_HOURS_PER_DAY: '8',
  WORK_STANDARD_DAYS_PER_WEEK: '5',
  WORK_WEEKLY_HOLIDAYS: '["SUN"]',
  WORK_MAX_HOURS_PER_DAY: '24',
  WORK_ALLOW_EDIT_PREVIOUS_LOGS: 'true',
  WORK_SUBMISSION_REMINDERS: 'true',
  WORK_APPROVAL_MODE: 'TWO_STAGE_MANAGER_ADMIN',

  // 4. Leave Policy
  LEAVE_DEFAULT_MONTHLY_ALLOWANCE: '2',
  LEAVE_ANNUAL_PAID_ALLOWANCE: '24',
  LEAVE_SICK_ALLOWANCE: '6',
  LEAVE_UNPAID_ENABLED: 'true',
  LEAVE_CARRY_FORWARD_ENABLED: 'false',
  LEAVE_CARRY_FORWARD_MAX_DAYS: '6',
  LEAVE_HOLIDAYS: '[]',
  LEAVE_APPLICATION_REMINDERS: 'true',

  // 5. Payroll & Billing
  PAYROLL_DEFAULT_SALARY_TYPE: 'HOURLY',
  PAYROLL_CYCLE: 'MONTHLY',
  PAYROLL_PAYMENT_DAY: '5',
  PAYROLL_STANDARD_MONTHLY_DAYS: '30',
  PAYROLL_ROUNDING_MODE: 'NEAREST_RUPEE',
  PAYROLL_DEFAULT_BILLING_RATE: '',
  PAYSLIP_COMPANY_BRANDING: 'LCAPTECH Technologies',
  PAYSLIP_FOOTER_MESSAGE: 'This is a computer-generated salary slip and does not require a physical signature.',
  RECEIPT_NUMBER_FORMAT: 'LCAP-RCPT-{YYYY}-{SEQ}',
  FINANCIAL_REPORT_INCLUDE_ZERO_REV: 'true',

  // 6. Notifications (In-app + Email)
  NOTIF_EMP_REGISTRATION_INAPP: 'true',
  NOTIF_EMP_REGISTRATION_EMAIL: 'true',
  NOTIF_EMP_APPROVAL_INAPP: 'true',
  NOTIF_EMP_APPROVAL_EMAIL: 'true',
  NOTIF_WORKLOG_SUBMIT_INAPP: 'true',
  NOTIF_WORKLOG_SUBMIT_EMAIL: 'false',
  NOTIF_LEAVE_APPLIED_INAPP: 'true',
  NOTIF_LEAVE_APPLIED_EMAIL: 'true',
  NOTIF_LEAVE_DECISION_INAPP: 'true',
  NOTIF_LEAVE_DECISION_EMAIL: 'true',
  NOTIF_SALARY_PAYMENT_INAPP: 'true',
  NOTIF_SALARY_PAYMENT_EMAIL: 'true',
  NOTIF_RECEIPT_GENERATED_INAPP: 'true',
  NOTIF_RECEIPT_GENERATED_EMAIL: 'true',
  NOTIF_SECURITY_ALERTS: 'true', // Mandatory, locked true

  // 7. Security
  SESSION_TTL_HOURS: '24',
  SECURITY_PASSWORD_MIN_LENGTH: '8',
  SECURITY_PASSWORD_COMPLEXITY: 'ALPHANUMERIC_SPECIAL',
  SECURITY_MAX_FAILED_ATTEMPTS: '5',
  SECURITY_LOCKOUT_MINUTES: '15',
  SECURITY_MANDATORY_ALERTS: 'true', // Mandatory, locked true

  // 8. Data & Reports
  REPORT_DEFAULT_DATE_RANGE: 'month',
  REPORT_EXCEL_INCLUDE_SUMMARY: 'true',
  REPORT_CSV_INCLUDE_HEADERS: 'true',
  REPORT_ALLOW_EMPLOYEE_EXPORT: 'true',
  REPORT_ALLOW_FINANCIAL_EXPORT: 'true',

  // 9. Email & OTP Control Centre
  EMAIL_PASSWORD_RESET_ENABLED: String(env.passwordResetEnabled),
  EMAIL_SENDER_ADDRESS: env.emailFrom || env.smtpFrom,
  OTP_EXPIRY_VALUE: String(env.otpExpiryMinutes),
  OTP_EXPIRY_UNIT: 'minutes',
  OTP_RESEND_COOLDOWN_VALUE: String(env.otpResendCooldownSeconds),
  OTP_RESEND_COOLDOWN_UNIT: 'seconds',
  OTP_MAX_ATTEMPTS_PER_CODE: String(env.otpMaxAttempts),
  OTP_LOCKOUT_DURATION_MINUTES: '15',

  OTP_LIMIT_HOURLY_ENABLED: 'false',
  OTP_LIMIT_HOURLY: '10',
  OTP_LIMIT_DAILY_ENABLED: 'false',
  OTP_LIMIT_DAILY: '25',
  OTP_LIMIT_WEEKLY_ENABLED: 'false',
  OTP_LIMIT_WEEKLY: '50',
  OTP_LIMIT_MONTHLY_ENABLED: 'false',
  OTP_LIMIT_MONTHLY: '100',
  OTP_LIMIT_YEARLY_ENABLED: 'false',
  OTP_LIMIT_YEARLY: '500',
  OTP_LIMIT_ALL_TIME_ENABLED: 'false',
  OTP_LIMIT_ALL_TIME: '1000',

  OTP_LIMIT_CUSTOM_DURATION_ENABLED: 'false',
  OTP_LIMIT_CUSTOM_DURATION_MAX: '20',
  OTP_LIMIT_CUSTOM_DURATION_VALUE: '12',
  OTP_LIMIT_CUSTOM_DURATION_UNIT: 'hours',

  OTP_LIMIT_CUSTOM_RANGE_ENABLED: 'false',
  OTP_LIMIT_CUSTOM_RANGE_MAX: '50',
  OTP_LIMIT_CUSTOM_RANGE_START: '',
  OTP_LIMIT_CUSTOM_RANGE_END: '',

  OTP_FAIL_DAILY_ENABLED: 'false',
  OTP_FAIL_DAILY: '10',
  OTP_FAIL_MONTHLY_ENABLED: 'false',
  OTP_FAIL_MONTHLY: '50',
  OTP_FAIL_ALL_TIME_ENABLED: 'false',
  OTP_FAIL_ALL_TIME: '200',
};

export function getAuthorizedSenderDomains(): string[] {
  const domains = new Set<string>(['lcaptech.com', 'resend.dev']);
  const extractDomain = (addr: string) => {
    const match = addr.match(/<([^>]+)>/)?.[1] || addr;
    const at = match.lastIndexOf('@');
    if (at >= 0) {
      const dom = match.slice(at + 1).trim().toLowerCase();
      if (dom) domains.add(dom);
    }
  };
  if (env.emailFrom) extractDomain(env.emailFrom);
  if (env.smtpFrom) extractDomain(env.smtpFrom);
  return Array.from(domains);
}

export const SENSITIVE_SECURITY_KEYS = new Set([
  'SESSION_TTL_HOURS',
  'SECURITY_PASSWORD_MIN_LENGTH',
  'SECURITY_PASSWORD_COMPLEXITY',
  'SECURITY_MAX_FAILED_ATTEMPTS',
  'SECURITY_LOCKOUT_MINUTES',
  'EMAIL_PASSWORD_RESET_ENABLED',
  'EMAIL_SENDER_ADDRESS',
  'OTP_MAX_ATTEMPTS_PER_CODE',
  'OTP_LOCKOUT_DURATION_MINUTES',
]);

export const CRITICAL_POLICY_KEYS = new Set([
  ...SENSITIVE_SECURITY_KEYS,
  'ALLOW_EMPLOYEE_REGISTRATION',
  'REQUIRE_ADMIN_EMPLOYEE_ACTIVATION',
  'PAYROLL_DEFAULT_SALARY_TYPE',
  'WORK_MAX_HOURS_PER_DAY',
  'OTP_EXPIRY_VALUE',
  'OTP_EXPIRY_UNIT',
  'OTP_RESEND_COOLDOWN_VALUE',
  'OTP_RESEND_COOLDOWN_UNIT',
  'OTP_LIMIT_HOURLY_ENABLED',
  'OTP_LIMIT_DAILY_ENABLED',
  'OTP_LIMIT_WEEKLY_ENABLED',
  'OTP_LIMIT_MONTHLY_ENABLED',
  'OTP_LIMIT_YEARLY_ENABLED',
  'OTP_LIMIT_ALL_TIME_ENABLED',
  'OTP_LIMIT_CUSTOM_DURATION_ENABLED',
  'OTP_LIMIT_CUSTOM_RANGE_ENABLED',
  'OTP_FAIL_DAILY_ENABLED',
  'OTP_FAIL_MONTHLY_ENABLED',
  'OTP_FAIL_ALL_TIME_ENABLED',
]);

export const LOCKED_MANDATORY_KEYS = new Set([
  'NOTIF_SECURITY_ALERTS',
  'SECURITY_MANDATORY_ALERTS',
]);

export async function getAllSettingsMap(): Promise<Record<string, string>> {
  const rows = await prisma.systemSetting.findMany();
  const map: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

export async function getSettingValue(key: string): Promise<string> {
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  if (row) return row.value;
  return DEFAULT_SETTINGS[key] ?? '';
}

export async function getNumericSetting(key: string, fallback: number): Promise<number> {
  const raw = await getSettingValue(key);
  const num = Number(raw);
  return Number.isFinite(num) ? num : fallback;
}

export function validateSettingPair(key: string, rawValue: unknown): { key: string; value: string } {
  const val = String(rawValue ?? '').trim();

  if (LOCKED_MANDATORY_KEYS.has(key)) {
    if (val !== 'true') {
      throw new Error(`Mandatory security setting "${key}" cannot be disabled.`);
    }
    return { key, value: 'true' };
  }

  switch (key) {
    case 'COMPANY_NAME':
    case 'PAYSLIP_COMPANY_BRANDING':
      if (val.length < 2 || val.length > 120) {
        throw new Error(`${key.replace(/_/g, ' ')} must be between 2 and 120 characters.`);
      }
      return { key, value: val };

    case 'ORG_EMAIL':
      if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        throw new Error('Company Email must be a valid email address.');
      }
      return { key, value: val };

    case 'ORG_LOGO_URL':
      if (
        val &&
        !val.startsWith('data:image/') &&
        !val.startsWith('https://') &&
        !val.startsWith('http://') &&
        !val.startsWith('/')
      ) {
        throw new Error('Company logo must be a valid image upload or URL.');
      }
      if (val.length > 1500000) {
        throw new Error('Company logo payload is too large (max ~1 MB).');
      }
      return { key, value: val };

    case 'WORK_STANDARD_HOURS_PER_DAY': {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 1 || n > 16) {
        throw new Error('Standard working hours per day must be between 1 and 16.');
      }
      return { key, value: String(n) };
    }

    case 'WORK_STANDARD_DAYS_PER_WEEK': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 7) {
        throw new Error('Standard working days per week must be between 1 and 7.');
      }
      return { key, value: String(n) };
    }

    case 'WORK_MAX_HOURS_PER_DAY': {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 1 || n > 24) {
        throw new Error('Maximum work-log hours per day must be between 1 and 24.');
      }
      return { key, value: String(n) };
    }

    case 'LEAVE_DEFAULT_MONTHLY_ALLOWANCE':
    case 'LEAVE_ANNUAL_PAID_ALLOWANCE':
    case 'LEAVE_SICK_ALLOWANCE':
    case 'LEAVE_CARRY_FORWARD_MAX_DAYS': {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0 || n > 365) {
        throw new Error(`${key.replace(/_/g, ' ')} must be between 0 and 365.`);
      }
      return { key, value: String(n) };
    }

    case 'LEAVE_HOLIDAYS':
    case 'WORK_WEEKLY_HOLIDAYS': {
      try {
        const parsed = JSON.parse(val || '[]');
        if (!Array.isArray(parsed)) throw new Error('Must be an array.');
        return { key, value: JSON.stringify(parsed) };
      } catch {
        throw new Error(`${key.replace(/_/g, ' ')} must be a valid JSON list.`);
      }
    }

    case 'PAYROLL_PAYMENT_DAY': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 28) {
        throw new Error('Preferred monthly salary payment date must be between 1 and 28.');
      }
      return { key, value: String(n) };
    }

    case 'PAYROLL_STANDARD_MONTHLY_DAYS': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 20 || n > 31) {
        throw new Error('Standard monthly working days must be between 20 and 31.');
      }
      return { key, value: String(n) };
    }

    case 'PAYROLL_DEFAULT_BILLING_RATE': {
      if (!val) return { key, value: '' };
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0 || n > 1000000) {
        throw new Error('Default client billing rate must be between 0 and 10,00,000.');
      }
      return { key, value: String(n) };
    }

    case 'SESSION_TTL_HOURS': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 168) {
        throw new Error('Session expiration duration must be between 1 and 168 hours.');
      }
      return { key, value: String(n) };
    }

    case 'SECURITY_PASSWORD_MIN_LENGTH': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 8 || n > 64) {
        throw new Error('Password minimum length must be between 8 and 64 characters.');
      }
      return { key, value: String(n) };
    }

    case 'SECURITY_MAX_FAILED_ATTEMPTS': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 3 || n > 15) {
        throw new Error('Maximum failed login attempts must be between 3 and 15.');
      }
      return { key, value: String(n) };
    }

    case 'SECURITY_LOCKOUT_MINUTES': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 5 || n > 1440) {
        throw new Error('Account lockout duration must be between 5 and 1440 minutes.');
      }
      return { key, value: String(n) };
    }

    case 'EMAIL_SENDER_ADDRESS': {
      if (!val) return { key, value: env.emailFrom || env.smtpFrom };
      const addr = val.match(/<([^>]+)>/)?.[1] || val;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
        throw new Error('Sender email must be a valid email address.');
      }
      const dom = addr.slice(addr.lastIndexOf('@') + 1).toLowerCase();
      const authorized = getAuthorizedSenderDomains();
      if (!authorized.includes(dom)) {
        throw new Error(
          `Sender domain "${dom}" is not authorized. Allowed verified domains: ${authorized.join(', ')}.`
        );
      }
      return { key, value: val };
    }

    case 'OTP_EXPIRY_VALUE': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 3600) {
        throw new Error('OTP expiration duration must be between 1 and 3600.');
      }
      return { key, value: String(n) };
    }

    case 'OTP_RESEND_COOLDOWN_VALUE': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 10 || n > 3600) {
        throw new Error('OTP resend cooldown must be at least 10 and at most 3600.');
      }
      return { key, value: String(n) };
    }

    case 'OTP_MAX_ATTEMPTS_PER_CODE': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 10) {
        throw new Error('Maximum verification attempts per OTP must be between 1 and 10.');
      }
      return { key, value: String(n) };
    }

    case 'OTP_LOCKOUT_DURATION_MINUTES': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 1440) {
        throw new Error('Temporary verification lockout duration must be between 1 and 1440 minutes.');
      }
      return { key, value: String(n) };
    }

    case 'OTP_LIMIT_HOURLY':
    case 'OTP_LIMIT_DAILY':
    case 'OTP_LIMIT_WEEKLY':
    case 'OTP_LIMIT_MONTHLY':
    case 'OTP_LIMIT_YEARLY':
    case 'OTP_LIMIT_ALL_TIME':
    case 'OTP_LIMIT_CUSTOM_DURATION_MAX':
    case 'OTP_LIMIT_CUSTOM_DURATION_VALUE':
    case 'OTP_LIMIT_CUSTOM_RANGE_MAX':
    case 'OTP_FAIL_DAILY':
    case 'OTP_FAIL_MONTHLY':
    case 'OTP_FAIL_ALL_TIME': {
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > 1000000) {
        throw new Error(`${key.replace(/_/g, ' ')} must be a positive integer.`);
      }
      return { key, value: String(n) };
    }

    case 'OTP_LIMIT_CUSTOM_RANGE_START':
    case 'OTP_LIMIT_CUSTOM_RANGE_END': {
      if (val && !/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        throw new Error('Custom date range must use YYYY-MM-DD format.');
      }
      return { key, value: val };
    }

    default:
      if (val.length > 2000) {
        throw new Error(`Value for ${key} is too long.`);
      }
      return { key, value: val };
  }
}

export async function getAdminSettingsPayload(currentSessionId?: string) {
  const [rows, activeSessions, securityAudits, settingsAudits] = await Promise.all([
    prisma.systemSetting.findMany({ orderBy: { key: 'asc' } }),
    prisma.session.findMany({
      where: {
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            adminProfile: { select: { fullName: true } },
            managerProfile: { select: { fullName: true } },
            employeeProfile: { select: { fullName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.auditLog.findMany({
      where: {
        action: {
          in: [
            'SYSTEM_SETTINGS_UPDATED',
            'SESSION_REVOKED',
            'PASSWORD_CHANGED',
            'PASSWORD_RESET_COMPLETED',
            'TEST_EMAIL_SENT',
            'ACCOUNT_UNLOCKED',
            'ADMIN_ACCOUNT_CREATED',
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
      take: 20,
    }),
    prisma.auditLog.findMany({
      where: { entityType: 'SYSTEM_SETTING' },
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
    }),
  ]);

  const values: Record<string, string> = { ...DEFAULT_SETTINGS };
  let latestRow: (typeof rows)[number] | null = null;
  for (const r of rows) {
    values[r.key] = r.value;
    if (!latestRow || r.updatedAt > latestRow.updatedAt) {
      latestRow = r;
    }
  }

  let lastUpdatedBy: { id: string; fullName: string; email: string } | null = null;
  if (latestRow?.updatedBy) {
    const updater = await prisma.user.findUnique({
      where: { id: latestRow.updatedBy },
      select: {
        id: true,
        email: true,
        adminProfile: { select: { fullName: true } },
      },
    });
    if (updater) {
      lastUpdatedBy = {
        id: updater.id,
        fullName: updater.adminProfile?.fullName || updater.email,
        email: updater.email,
      };
    }
  }

  let lastTestEmail: Record<string, unknown> | null = null;
  if (values.LAST_TEST_EMAIL_RESULT) {
    try {
      lastTestEmail = JSON.parse(values.LAST_TEST_EMAIL_RESULT);
    } catch {
      lastTestEmail = null;
    }
  }

  return {
    settings: rows,
    values,
    meta: {
      lastUpdatedAt: latestRow ? latestRow.updatedAt.toISOString() : null,
      lastUpdatedBy,
    },
    environment: {
      emailProvider: env.emailProvider || 'resend',
      emailFrom: values.EMAIL_SENDER_ADDRESS || env.emailFrom || env.smtpFrom,
      authorizedSenderDomains: getAuthorizedSenderDomains(),
      emailConfigured: isResendConfigured(),
      passwordResetEnabled: values.EMAIL_PASSWORD_RESET_ENABLED === 'true',
      passwordRecoveryReady:
        values.EMAIL_PASSWORD_RESET_ENABLED === 'true' && isPasswordRecoveryConfigured(),
      otpExpiryMinutes: env.otpExpiryMinutes,
      otpResendCooldownSeconds: env.otpResendCooldownSeconds,
      otpMaxAttempts: env.otpMaxAttempts,
      lastTestEmail,
    },
    sessions: activeSessions.map((s) => ({
      id: s.id,
      userId: s.userId,
      email: s.user.email,
      role: s.user.role,
      fullName:
        s.user.adminProfile?.fullName ||
        s.user.managerProfile?.fullName ||
        s.user.employeeProfile?.fullName ||
        s.user.email,
      ipAddress: s.ipAddress || '—',
      userAgent: s.userAgent || '—',
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: Boolean(currentSessionId && s.id === currentSessionId),
    })),
    recentSecurityActivity: securityAudits.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      actorName: a.actor?.adminProfile?.fullName || a.actor?.email || 'System',
      ipAddress: a.ipAddress || '—',
      createdAt: a.createdAt.toISOString(),
    })),
    settingsHistory: settingsAudits.map((a) => ({
      id: a.id,
      action: a.action,
      actorName: a.actor?.adminProfile?.fullName || a.actor?.email || 'System',
      oldValue: a.redactedPreviousValue,
      newValue: a.redactedNewValue,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function getOtpAnalyticsAndEmployees(query: {
  period?: string;
  from?: string;
  to?: string;
  search?: string;
}) {
  const settings = await getAllSettingsMap();
  const now = new Date();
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

  // Resolve requested filter range in IST
  let rangeStart: Date;
  let rangeEnd: Date;
  const period = query.period || 'month';
  if (period === 'year') {
    rangeStart = new Date(Date.UTC(todayDate.getUTCFullYear(), 0, 1) - istOffsetMs);
    rangeEnd = new Date(Date.UTC(todayDate.getUTCFullYear() + 1, 0, 1) - istOffsetMs - 1);
  } else {
    const resolved = resolveDateRange({
      period: query.from && query.to ? undefined : period,
      from: query.from,
      to: query.to,
    });
    rangeStart = new Date(resolved.start.getTime() - istOffsetMs);
    rangeEnd = new Date(resolved.end.getTime() + 86400 * 1000 - istOffsetMs - 1);
  }

  const [
    requestsToday,
    requestsThisWeek,
    requestsThisMonth,
    requestsAllTime,
    eventsInRange,
    expiredOtps,
    employees,
    empChallengeAgg,
    empEventAgg,
  ] = await Promise.all([
    prisma.passwordResetChallenge.count({ where: { createdAt: { gte: dayStart } } }),
    prisma.passwordResetChallenge.count({ where: { createdAt: { gte: weekStart } } }),
    prisma.passwordResetChallenge.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.passwordResetChallenge.count(),
    prisma.otpUsageEvent.groupBy({
      by: ['eventType'],
      where: { createdAt: { gte: rangeStart, lte: rangeEnd } },
      _count: { _all: true },
    }),
    prisma.passwordResetChallenge.count({
      where: {
        createdAt: { gte: rangeStart, lte: rangeEnd },
        verifiedAt: null,
        usedAt: null,
        expiresAt: { lte: now },
      },
    }),
    prisma.employeeProfile.findMany({
      where: {
        user: { deletedAt: null },
        ...(query.search?.trim()
          ? {
              OR: [
                { fullName: { contains: query.search.trim(), mode: 'insensitive' } },
                { employeeCode: { contains: query.search.trim(), mode: 'insensitive' } },
                { user: { email: { contains: query.search.trim(), mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { id: true, email: true, accountStatus: true } },
        otpPolicy: true,
      },
      orderBy: { fullName: 'asc' },
      take: 100,
    }),
    prisma.passwordResetChallenge.groupBy({
      by: ['userId'],
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    prisma.otpUsageEvent.groupBy({
      by: ['userId', 'eventType'],
      where: { userId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const eventCountMap = new Map(eventsInRange.map((e) => [e.eventType, e._count._all]));

  // Compute remaining configured allowance (tightest enabled org limit)
  const allowanceCandidates: Array<{ label: string; remaining: number }> = [];
  if (settings.OTP_LIMIT_DAILY_ENABLED === 'true') {
    allowanceCandidates.push({
      label: 'Daily',
      remaining: Math.max(0, Number(settings.OTP_LIMIT_DAILY || 25) - requestsToday),
    });
  }
  if (settings.OTP_LIMIT_WEEKLY_ENABLED === 'true') {
    allowanceCandidates.push({
      label: 'Weekly',
      remaining: Math.max(0, Number(settings.OTP_LIMIT_WEEKLY || 50) - requestsThisWeek),
    });
  }
  if (settings.OTP_LIMIT_MONTHLY_ENABLED === 'true') {
    allowanceCandidates.push({
      label: 'Monthly',
      remaining: Math.max(0, Number(settings.OTP_LIMIT_MONTHLY || 100) - requestsThisMonth),
    });
  }
  if (settings.OTP_LIMIT_ALL_TIME_ENABLED === 'true') {
    allowanceCandidates.push({
      label: 'All-Time',
      remaining: Math.max(0, Number(settings.OTP_LIMIT_ALL_TIME || 1000) - requestsAllTime),
    });
  }
  allowanceCandidates.sort((a, b) => a.remaining - b.remaining);

  const challengeStatsByUser = new Map(
    empChallengeAgg.map((c) => [c.userId, { total: c._count._all, lastAt: c._max.createdAt }])
  );
  const userEvents = new Map<string, { verified: number; failed: number }>();
  for (const ev of empEventAgg) {
    if (!ev.userId) continue;
    const cur = userEvents.get(ev.userId) || { verified: 0, failed: 0 };
    if (ev.eventType === 'VERIFIED') cur.verified += ev._count._all;
    if (ev.eventType === 'VERIFY_FAILED') cur.failed += ev._count._all;
    userEvents.set(ev.userId, cur);
  }

  return {
    period: {
      from: formatDateISO(new Date(rangeStart.getTime() + istOffsetMs)),
      to: formatDateISO(new Date(rangeEnd.getTime() + istOffsetMs)),
    },
    stats: {
      requestsToday,
      requestsThisWeek,
      requestsThisMonth,
      requestsAllTime,
      sentEmails: eventCountMap.get('EMAIL_SENT') || 0,
      verifiedOtps: eventCountMap.get('VERIFIED') || 0,
      failedAttempts: eventCountMap.get('VERIFY_FAILED') || 0,
      expiredOtps,
      blockedRequests: eventCountMap.get('BLOCKED') || 0,
      failedEmailDeliveries: eventCountMap.get('EMAIL_FAILED') || 0,
      remainingAllowance:
        allowanceCandidates.length > 0
          ? `${allowanceCandidates[0].remaining} (${allowanceCandidates[0].label})`
          : 'No additional limit',
      resendQuota: 'Unavailable',
    },
    employees: employees.map((emp) => {
      const ch = challengeStatsByUser.get(emp.userId);
      const ev = userEvents.get(emp.userId) || { verified: 0, failed: 0 };
      const isLocked = Boolean(emp.otpPolicy?.lockedUntil && emp.otpPolicy.lockedUntil > now);
      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.user.email,
        accountStatus: emp.user.accountStatus,
        totalOtpRequests: ch?.total || 0,
        successfulVerifications: ev.verified,
        failedVerificationAttempts: ev.failed,
        lastOtpRequestAt: ch?.lastAt ? ch.lastAt.toISOString() : null,
        verificationStatus: isLocked
          ? 'LOCKED'
          : ev.verified > 0
            ? 'VERIFIED_HISTORY'
            : (ch?.total || 0) > 0
              ? 'PENDING_OR_EXPIRED'
              : 'NO_ACTIVITY',
        lockedUntil: isLocked ? emp.otpPolicy!.lockedUntil!.toISOString() : null,
        lockReason: isLocked ? emp.otpPolicy?.lockReason || null : null,
        policy: emp.otpPolicy
          ? {
              customHourlyLimitEnabled: emp.otpPolicy.customHourlyLimitEnabled,
              customHourlyLimit: emp.otpPolicy.customHourlyLimit,
              customDailyLimitEnabled: emp.otpPolicy.customDailyLimitEnabled,
              customDailyLimit: emp.otpPolicy.customDailyLimit,
              customMonthlyLimitEnabled: emp.otpPolicy.customMonthlyLimitEnabled,
              customMonthlyLimit: emp.otpPolicy.customMonthlyLimit,
            }
          : {
              customHourlyLimitEnabled: false,
              customHourlyLimit: null,
              customDailyLimitEnabled: false,
              customDailyLimit: null,
              customMonthlyLimitEnabled: false,
              customMonthlyLimit: null,
            },
      };
    }),
  };
}
