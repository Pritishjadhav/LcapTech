import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import {
  AccountStatus,
  ChangeApprovalStatus,
  LeaveDurationType,
  LeaveRequestStatus,
  PayrollStatus,
  Prisma,
  ProfileCompletionStatus,
  Role,
  VerificationStatus,
  WorkLogApprovalStatus,
  WorkLogPaymentStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import {
  requireActiveAccount,
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { getNumericSetting, getSettingValue } from '../services/settingsService.js';
import { createNotification } from '../services/notifications.js';
import {
  generateSalaryReceiptPDFBuffer,
  type ReceiptSnapshotData,
} from '../services/pdfReceipt.js';
import {
  sendStoredAttachment,
  serializeUploadedAttachment,
  storedAttachmentExists,
} from '../utils/attachments.js';
import {
  buildSalarySlipFilename,
  generateSalarySlipPdfBuffer,
} from '../services/pdfSalarySlip.js';
import type { SalarySlipSnapshot } from '../services/salarySlipService.js';
import { publishPortalEvent } from '../services/realtime.js';
import {
  decryptField,
  encryptField,
  generateRandomToken,
  maskAadhaar,
  maskAccountNumber,
  maskIdentifier,
  maskPan,
} from '../utils/crypto.js';
import {
  formatDateISO,
  getTodayKolkataISO,
  isFutureKolkataDate,
  parseDateISO,
  resolveDateRange,
} from '../utils/dates.js';
import { fromPaise, multiplyHoursAndRate, sumDecimals, toPaise } from '../utils/money.js';
import {
  computeHoursFromTimes,
  employeePartialProfileSchema,
  employeeProfileSchema,
  workLogInputSchema,
} from '../utils/validators.js';

const WORKLOG_ATTACHMENTS_DIR = path.resolve(process.cwd(), 'uploads/worklog-attachments');
try {
  if (!fs.existsSync(WORKLOG_ATTACHMENTS_DIR)) {
    fs.mkdirSync(WORKLOG_ATTACHMENTS_DIR, { recursive: true });
  }
} catch {
  // Read-only filesystem in edge/serverless runtimes
}

const attachmentUpload = multer({
  storage:
    process.env.CLOUDFLARE_WORKER === 'true'
      ? multer.memoryStorage()
      : multer.diskStorage({
          destination: (_req, _file, cb) => cb(null, WORKLOG_ATTACHMENTS_DIR),
          filename: (_req, file, cb) => {
            const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
            cb(null, `wl_${Date.now()}_${generateRandomToken(6)}${ext}`);
          },
        }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    cb(null, allowed.includes(file.mimetype));
  },
});

function findRateForDate(
  rates: Array<{ hourlyRate: Prisma.Decimal; effectiveFrom: Date; effectiveTo: Date | null }>,
  workDate: Date
): Prisma.Decimal | null {
  const workTime = workDate.getTime();
  for (const r of rates) {
    const start = r.effectiveFrom.getTime();
    const end = r.effectiveTo ? r.effectiveTo.getTime() : Number.POSITIVE_INFINITY;
    if (workTime >= start && workTime <= end) {
      return r.hourlyRate;
    }
  }
  return null;
}

const router = Router();

router.use(requireAuth, requireRole(Role.EMPLOYEE), requirePasswordChanged);

function computeCompletionPercent(fields: {
  fullName?: string | null;
  gender?: string | null;
  hasAadhaar: boolean;
  hasPan: boolean;
  phoneNumber?: string | null;
  hasUan: boolean;
  uanNotApplicable?: boolean;
  hasPf: boolean;
  pfNotApplicable?: boolean;
  dateOfJoining?: Date | null;
  hasManager: boolean;
  hasBank: boolean;
}): number {
  const checks = [
    Boolean(fields.fullName),
    Boolean(fields.gender),
    fields.hasAadhaar,
    fields.hasPan,
    Boolean(fields.phoneNumber),
    fields.hasUan || Boolean(fields.uanNotApplicable),
    fields.hasPf || Boolean(fields.pfNotApplicable),
    fields.hasBank,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

function resolveEmployeePeriodRange(
  params: { period?: string; from?: string; to?: string; month?: string },
  dateOfJoining?: Date | null
): { start: Date; end: Date; periodMode: string } {
  const todayKolkata = parseDateISO(getTodayKolkataISO());
  const { period, from, to, month } = params;

  if (from !== undefined || to !== undefined) {
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw Object.assign(new Error('Both valid From and To dates (YYYY-MM-DD) are required.'), {
        statusCode: 400,
      });
    }
    const start = parseDateISO(from);
    const end = parseDateISO(to);
    if (start > end) {
      throw Object.assign(new Error('From date cannot be after To date.'), { statusCode: 400 });
    }
    if (start > todayKolkata || end > todayKolkata) {
      throw Object.assign(new Error('Future dates cannot be selected.'), { statusCode: 400 });
    }
    return { start, end, periodMode: 'custom' };
  }

  if (month !== undefined) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw Object.assign(new Error('Invalid month format. Expected YYYY-MM.'), { statusCode: 400 });
    }
    const { start, end } = resolveDateRange({ month });
    return { start, end, periodMode: 'month' };
  }

  if (!period || period === 'all') {
    const start = dateOfJoining
      ? new Date(Math.min(dateOfJoining.getTime(), todayKolkata.getTime()))
      : new Date(Date.UTC(2020, 0, 1));
    return { start, end: todayKolkata, periodMode: 'all' };
  }

  const { start, end } = resolveDateRange({ period });
  return { start, end, periodMode: period };
}

/**
 * GET /api/employee/overview
 */
router.get('/overview', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: auth.userId },
      include: {
        reportingManager: { select: { id: true, fullName: true, designation: true, department: true } },
        bankDetails: { select: { verificationStatus: true, accountLast4: true, bankName: true } },
      },
    });

    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const fromParam = typeof req.query.from === 'string' && req.query.from ? req.query.from : undefined;
    const toParam = typeof req.query.to === 'string' && req.query.to ? req.query.to : undefined;
    const monthParam = typeof req.query.month === 'string' && req.query.month ? req.query.month : undefined;
    const periodParam = typeof req.query.period === 'string' && req.query.period ? req.query.period : undefined;

    const { start: rangeStart, end: rangeEnd, periodMode } = resolveEmployeePeriodRange(
      {
        period: periodParam,
        from: fromParam,
        to: toParam,
        month: monthParam,
      },
      profile.dateOfJoining
    );

    const todayKolkata = parseDateISO(getTodayKolkataISO());

    const [todayLog, periodLogs, allApprovedLogs, salaryRates, paidPayments, recentNotifications] = await Promise.all([
      prisma.workLog.findUnique({
        where: { employeeId_workDate: { employeeId: profile.id, workDate: todayKolkata } },
      }),
      prisma.workLog.findMany({
        where: {
          employeeId: profile.id,
          workDate: { gte: rangeStart, lte: rangeEnd },
        },
        include: {
          payrollItem: {
            include: {
              payroll: {
                select: {
                  id: true,
                  payrollStatus: true,
                  grossSalary: true,
                  bonus: true,
                  deductions: true,
                },
              },
            },
          },
        },
        orderBy: { workDate: 'desc' },
      }),
      prisma.workLog.findMany({
        where: {
          employeeId: profile.id,
          approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
        },
        include: { payrollItem: true },
      }),
      prisma.salaryRate.findMany({
        where: { employeeId: profile.id },
        orderBy: { effectiveFrom: 'desc' },
      }),
      prisma.payment.findMany({
        where: { employeeId: profile.id },
        include: {
          payroll: {
            select: {
              periodStart: true,
              periodEnd: true,
              totalApprovedHours: true,
              items: { include: { workLog: { select: { workDate: true } } } },
            },
          },
          receipt: { select: { id: true, receiptNumber: true, generatedAt: true } },
        },
        orderBy: { paymentDate: 'desc' },
      }),
      prisma.notification.findMany({
        where: { userId: auth.userId },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
    ]);

    const totalWorkingHours = sumDecimals(
      periodLogs
        .filter(
          (l) =>
            l.approvalStatus !== WorkLogApprovalStatus.DRAFT &&
            l.approvalStatus !== WorkLogApprovalStatus.MANAGER_REJECTED &&
            l.approvalStatus !== WorkLogApprovalStatus.ADMIN_REJECTED
        )
        .map((l) => l.hoursWorked)
    ).toFixed(2);
    const approvedHours = sumDecimals(
      periodLogs
        .filter((l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED)
        .map((l) => l.hoursWorked)
    ).toFixed(2);
    const managerApprovedHours = sumDecimals(
      periodLogs
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
            l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
        )
        .map((l) => l.hoursWorked)
    ).toFixed(2);
    const pendingHours = sumDecimals(
      periodLogs
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
            l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION
        )
        .map((l) => l.hoursWorked)
    ).toFixed(2);
    const rejectedCount = periodLogs.filter(
      (l) =>
        l.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
        l.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED
    ).length;

    const totalApprovedHoursAllTime = sumDecimals(allApprovedLogs.map((l) => l.hoursWorked));

    const periodApprovedLogs = periodLogs.filter(
      (l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
    );
    const computeLogAmount = (l: (typeof periodApprovedLogs)[number]) => {
      if (l.payrollItem) return l.payrollItem.calculatedAmount;
      const rate = findRateForDate(salaryRates, l.workDate);
      return rate ? multiplyHoursAndRate(l.hoursWorked, rate) : new Prisma.Decimal(0);
    };
    const isLogPaid = (l: (typeof periodApprovedLogs)[number]) =>
      l.paymentStatus === WorkLogPaymentStatus.PAID ||
      l.payrollItem?.payroll?.payrollStatus === PayrollStatus.PAID;

    let earnedPaise = toPaise(sumDecimals(periodApprovedLogs.map(computeLogAmount)));
    let paidPaise = toPaise(sumDecimals(periodApprovedLogs.filter(isLogPaid).map(computeLogAmount)));

    // Allocate payroll-level bonus/deductions accurately to the in-range work logs
    const payrollAllocations = new Map<
      string,
      { inRangePaise: bigint; grossPaise: bigint; netAdjPaise: bigint; isPaid: boolean }
    >();
    for (const l of periodApprovedLogs) {
      const pr = l.payrollItem?.payroll;
      if (!pr || !l.payrollItem) continue;
      const cur = payrollAllocations.get(pr.id) ?? {
        inRangePaise: 0n,
        grossPaise: toPaise(pr.grossSalary),
        netAdjPaise: toPaise(pr.bonus) - toPaise(pr.deductions),
        isPaid: pr.payrollStatus === PayrollStatus.PAID,
      };
      cur.inRangePaise += toPaise(l.payrollItem.calculatedAmount);
      payrollAllocations.set(pr.id, cur);
    }
    for (const alloc of payrollAllocations.values()) {
      if (alloc.netAdjPaise === 0n || alloc.grossPaise <= 0n) continue;
      const adjShare =
        alloc.inRangePaise >= alloc.grossPaise
          ? alloc.netAdjPaise
          : (alloc.netAdjPaise * alloc.inRangePaise) / alloc.grossPaise;
      earnedPaise += adjShare;
      if (alloc.isPaid) paidPaise += adjShare;
    }

    const totalSalaryEarnedDec = fromPaise(earnedPaise > 0n ? earnedPaise : 0n);
    const totalPaidSalaryDec = fromPaise(paidPaise > 0n ? paidPaise : 0n);
    const pendingPaise = earnedPaise - paidPaise;
    const pendingSalaryBalanceDec = fromPaise(pendingPaise > 0n ? pendingPaise : 0n);

    const filteredPayments =
      periodMode === 'all'
        ? paidPayments
        : paidPayments.filter((p) =>
            p.payroll.items.some(
              (item) => item.workLog.workDate >= rangeStart && item.workLog.workDate <= rangeEnd
            )
          );

    res.json({
      accountStatus: auth.accountStatus,
      profileSummary: {
        id: profile.id,
        employeeCode: profile.employeeCode,
        fullName: profile.fullName,
        designation: profile.designation || null,
        department: profile.department || null,
        profilePhotoUrl: profile.profilePhotoUrl || null,
        dateOfJoining: profile.dateOfJoining ? formatDateISO(profile.dateOfJoining) : '',
        profileCompletionPercent: profile.profileCompletionPercent,
        profileCompletionStatus: profile.profileCompletionStatus,
        reportingManager: profile.reportingManager,
      },
      metrics: {
        todayHours: todayLog ? Number(todayLog.hoursWorked).toFixed(2) : '0.00',
        totalWorkingHours,
        totalMonthlyHours: totalWorkingHours,
        managerApprovedHours,
        approvedHours,
        totalApprovedHoursAllTime: totalApprovedHoursAllTime.toFixed(2),
        pendingApprovalHours: pendingHours,
        rejectedCount,
        totalPaidSalary: totalPaidSalaryDec.toFixed(2),
        pendingSalaryBalance: pendingSalaryBalanceDec.toFixed(2),
        totalSalaryEarned: totalSalaryEarnedDec.toFixed(2),
        currentHourlyRate: salaryRates[0]?.hourlyRate?.toFixed(2) || null,
      },
      paymentHistory: filteredPayments.slice(0, 10).map((p) => ({
        id: p.id,
        amount: p.amount.toString(),
        paymentDate: formatDateISO(p.paymentDate),
        paymentMethod: p.paymentMethod,
        transactionReference: p.transactionReference,
        receiptId: p.receipt?.id || null,
        receiptNumber: p.receipt?.receiptNumber || null,
      })),
      recentNotifications,
      periodRange: {
        mode: periodMode,
        from: formatDateISO(rangeStart),
        to: formatDateISO(rangeEnd),
      },
    });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

/**
 * GET /api/employee/profile
 */
router.get('/profile', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const [profile, managers, pendingChanges] = await Promise.all([
      prisma.employeeProfile.findUnique({
        where: { userId: auth.userId },
        include: {
          user: { select: { email: true, accountStatus: true } },
          reportingManager: {
            select: { id: true, managerCode: true, fullName: true, department: true, designation: true },
          },
          bankDetails: true,
        },
      }),
      prisma.managerProfile.findMany({
        where: { user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null } },
        select: { id: true, fullName: true, department: true, designation: true },
        orderBy: { fullName: 'asc' },
      }),
      prisma.profileChangeRequest.findMany({
        where: {
          employee: { userId: auth.userId },
          approvalStatus: ChangeApprovalStatus.PENDING,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const decryptedUan = decryptField(profile.encryptedUanNumber);
    const decryptedPf = decryptField(profile.encryptedPfNumber);
    const decryptedEsic = decryptField(profile.encryptedEsicNumber);

    res.json({
      profile: {
        id: profile.id,
        employeeCode: profile.employeeCode,
        email: profile.user.email,
        accountStatus: profile.user.accountStatus,
        fullName: profile.fullName,
        gender: profile.gender || '',
        aadhaarMasked: profile.aadhaarLast4 ? `XXXX-XXXX-${profile.aadhaarLast4}` : null,
        hasAadhaar: Boolean(profile.encryptedAadhaarNumber),
        panMasked: profile.panMasked || null,
        hasPan: Boolean(profile.encryptedPanNumber),
        uanMasked: decryptedUan ? maskIdentifier(decryptedUan, 4) : null,
        hasUan: Boolean(profile.encryptedUanNumber),
        uanNotApplicable: profile.uanNotApplicable,
        pfMasked: decryptedPf ? maskIdentifier(decryptedPf, 4) : null,
        hasPf: Boolean(profile.encryptedPfNumber),
        pfNotApplicable: profile.pfNotApplicable,
        esicMasked: decryptedEsic ? maskIdentifier(decryptedEsic, 4) : null,
        hasEsic: Boolean(profile.encryptedEsicNumber),
        esicNotApplicable: profile.esicNotApplicable,
        phoneNumber: profile.phoneNumber || '',
        dateOfBirth: profile.dateOfBirth ? formatDateISO(profile.dateOfBirth) : '',
        residentialAddress: profile.residentialAddress || '',
        profilePhotoUrl: profile.profilePhotoUrl || '',
        aadhaarDocUrl: profile.aadhaarDocUrl || '',
        aadhaarDocName: profile.aadhaarDocName || '',
        panDocUrl: profile.panDocUrl || '',
        panDocName: profile.panDocName || '',
        kycVerifiedAt: profile.kycVerifiedAt ? profile.kycVerifiedAt.toISOString() : null,
        designation: profile.designation || '',
        department: profile.department || '',
        employmentType: profile.employmentType || '',
        dateOfJoining: profile.dateOfJoining ? formatDateISO(profile.dateOfJoining) : '',
        reportingManagerId: profile.reportingManagerId || '',
        pendingReportingManagerId: profile.pendingReportingManagerId || '',
        reportingManager: profile.reportingManager,
        profileCompletionPercent: profile.profileCompletionPercent,
        profileCompletionStatus: profile.profileCompletionStatus,
        bankDetails: profile.bankDetails
          ? {
              accountHolderName: profile.bankDetails.accountHolderName,
              bankName: profile.bankDetails.bankName,
              accountNumberMasked: maskAccountNumber(
                decryptField(profile.bankDetails.encryptedAccountNumber)
              ),
              ifscCode: profile.bankDetails.ifscCode,
              branchName: profile.bankDetails.branchName || '',
              accountType: profile.bankDetails.accountType || '',
              verificationStatus: profile.bankDetails.verificationStatus,
            }
          : null,
      },
      activeManagers: auth.accountStatus === AccountStatus.ACTIVE ? managers : [],
      reportingManagerAccessLocked: auth.accountStatus !== AccountStatus.ACTIVE,
      pendingChangeRequests: pendingChanges,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/employee/profile/reveal
 * Allows an authenticated employee to securely reveal one of their own encrypted sensitive fields.
 */
router.post('/profile/reveal', async (req, res, next) => {
  try {
    const field = req.body?.field as string | undefined;
    const allowed = new Set(['aadhaar', 'pan', 'uan', 'pf', 'esic', 'bankAccount']);
    if (!field || !allowed.has(field)) {
      res.status(400).json({ error: 'Invalid sensitive field requested.' });
      return;
    }

    const auth = req.auth!;
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: auth.userId },
      include: { bankDetails: true },
    });
    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    let value: string | null = null;
    if (field === 'aadhaar') value = decryptField(profile.encryptedAadhaarNumber);
    else if (field === 'pan') value = decryptField(profile.encryptedPanNumber);
    else if (field === 'uan') value = decryptField(profile.encryptedUanNumber);
    else if (field === 'pf') value = decryptField(profile.encryptedPfNumber);
    else if (field === 'esic') value = decryptField(profile.encryptedEsicNumber);
    else if (field === 'bankAccount') {
      value = decryptField(profile.bankDetails?.encryptedAccountNumber);
    }

    await recordAuditLog({
      performedBy: auth.userId,
      action: 'EMPLOYEE_SENSITIVE_FIELD_REVEALED',
      entityType: 'EMPLOYEE_PROFILE',
      entityId: profile.id,
      newValue: { field },
      ipAddress: req.ip,
    });

    res.json({ field, value: value || '' });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/employee/profile
 * Partial update: updates only fields explicitly provided without overwriting unchanged DB values.
 */
router.patch('/profile', async (req, res, next) => {
  try {
    const allowEdit = await getSettingValue('ALLOW_EMPLOYEE_PROFILE_EDIT');
    if (allowEdit === 'false') {
      res.status(403).json({
        error: 'Employee self-service profile editing is currently disabled by the administrator.',
      });
      return;
    }

    const parsed = employeePartialProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation error.' });
      return;
    }

    const auth = req.auth!;
    const data = parsed.data;

    if (Object.keys(req.body || {}).length === 0) {
      res.json({ message: 'No changes detected.', unchanged: true });
      return;
    }

    const existing = await prisma.employeeProfile.findUnique({
      where: { userId: auth.userId },
      include: { bankDetails: true, user: { select: { accountStatus: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    let nextReportingManagerId = existing.reportingManagerId;
    if (
      !existing.reportingManagerId &&
      data.reportingManagerId &&
      auth.accountStatus === AccountStatus.ACTIVE
    ) {
      const mgr = await prisma.managerProfile.findFirst({
        where: {
          id: data.reportingManagerId,
          user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null },
        },
      });
      if (!mgr) {
        res.status(400).json({ error: 'Selected reporting manager is not active.' });
        return;
      }
      nextReportingManagerId = mgr.id;
    }

    await prisma.$transaction(async (tx) => {
      const aadhaarCipher =
        data.aadhaarNumber && !data.aadhaarNumber.startsWith('XXXX')
          ? encryptField(data.aadhaarNumber)
          : existing.encryptedAadhaarNumber;
      const aadhaarLast4 =
        data.aadhaarNumber && !data.aadhaarNumber.startsWith('XXXX')
          ? data.aadhaarNumber.slice(-4)
          : existing.aadhaarLast4;

      const panCipher =
        data.panNumber && !data.panNumber.includes('XXXX')
          ? encryptField(data.panNumber)
          : existing.encryptedPanNumber;
      const panMasked =
        data.panNumber && !data.panNumber.includes('XXXX')
          ? maskPan(data.panNumber)
          : existing.panMasked;

      const nextUanNA =
        data.uanNotApplicable !== undefined ? Boolean(data.uanNotApplicable) : existing.uanNotApplicable;
      const uanCipher = nextUanNA
        ? null
        : data.uanNumber && !data.uanNumber.startsWith('XXXX')
          ? encryptField(data.uanNumber)
          : existing.encryptedUanNumber;

      const nextPfNA =
        data.pfNotApplicable !== undefined ? Boolean(data.pfNotApplicable) : existing.pfNotApplicable;
      const pfCipher = nextPfNA
        ? null
        : data.pfNumber && !data.pfNumber.startsWith('XXXX')
          ? encryptField(data.pfNumber)
          : existing.encryptedPfNumber;

      const nextEsicNA =
        data.esicNotApplicable !== undefined ? Boolean(data.esicNotApplicable) : existing.esicNotApplicable;
      const esicCipher = nextEsicNA
        ? null
        : data.esicNumber && !data.esicNumber.startsWith('XXXX')
          ? encryptField(data.esicNumber)
          : existing.encryptedEsicNumber;

      const hasBankChanges =
        data.accountHolderName !== undefined ||
        data.bankName !== undefined ||
        data.branchName !== undefined ||
        data.accountType !== undefined ||
        data.ifscCode !== undefined ||
        Boolean(data.accountNumber && !data.accountNumber.startsWith('XXXX'));

      const isAccountApproved = existing.user.accountStatus === AccountStatus.ACTIVE;

      if (hasBankChanges) {
        const bankCipher =
          data.accountNumber && !data.accountNumber.startsWith('XXXX')
            ? encryptField(data.accountNumber)
            : existing.bankDetails?.encryptedAccountNumber || null;

        if (!bankCipher && !existing.bankDetails) {
          throw Object.assign(new Error('Bank account number is required for initial profile setup.'), {
            statusCode: 400,
          });
        }

        const bankLast4 =
          data.accountNumber && !data.accountNumber.startsWith('XXXX')
            ? data.accountNumber.slice(-4)
            : existing.bankDetails?.accountLast4 || '';

        const nextHolder = data.accountHolderName ?? existing.bankDetails?.accountHolderName ?? (data.fullName || existing.fullName);
        const nextBankName = data.bankName ?? existing.bankDetails?.bankName;
        const nextIfsc = data.ifscCode ?? existing.bankDetails?.ifscCode;

        if (!nextBankName || !nextIfsc) {
          throw Object.assign(new Error('Bank name and IFSC code are required.'), { statusCode: 400 });
        }

        await tx.employeeBankDetail.upsert({
          where: { employeeId: existing.id },
          create: {
            employeeId: existing.id,
            accountHolderName: nextHolder,
            bankName: nextBankName,
            encryptedAccountNumber: bankCipher!,
            accountLast4: bankLast4,
            ifscCode: nextIfsc,
            branchName: data.branchName || null,
            accountType: data.accountType || null,
            verificationStatus: isAccountApproved ? VerificationStatus.VERIFIED : VerificationStatus.PENDING,
          },
          update: {
            ...(data.accountHolderName !== undefined ? { accountHolderName: data.accountHolderName } : {}),
            ...(data.bankName !== undefined ? { bankName: data.bankName } : {}),
            ...(data.accountNumber && !data.accountNumber.startsWith('XXXX')
              ? { encryptedAccountNumber: bankCipher!, accountLast4: bankLast4 }
              : {}),
            ...(data.ifscCode !== undefined ? { ifscCode: data.ifscCode } : {}),
            ...(data.branchName !== undefined ? { branchName: data.branchName || null } : {}),
            ...(data.accountType !== undefined ? { accountType: data.accountType || null } : {}),
            ...(isAccountApproved ? { verificationStatus: VerificationStatus.VERIFIED } : {}),
          },
        });
      }

      const nextFullName = data.fullName ?? existing.fullName;
      const nextGender = data.gender ?? existing.gender ?? 'Prefer Not to Say';
      const nextPhone = data.phoneNumber ?? existing.phoneNumber ?? '';
      const nextDoj = data.dateOfJoining ? parseDateISO(data.dateOfJoining) : existing.dateOfJoining;

      const completion = computeCompletionPercent({
        fullName: nextFullName,
        gender: nextGender,
        hasAadhaar: Boolean(aadhaarCipher),
        hasPan: Boolean(panCipher),
        phoneNumber: nextPhone,
        hasUan: Boolean(uanCipher),
        uanNotApplicable: nextUanNA,
        hasPf: Boolean(pfCipher),
        pfNotApplicable: nextPfNA,
        dateOfJoining: nextDoj,
        hasManager: Boolean(nextReportingManagerId),
        hasBank: Boolean(existing.bankDetails || hasBankChanges),
      });

      const nextProfileStatus =
        isAccountApproved && completion === 100
          ? ProfileCompletionStatus.VERIFIED
          : completion === 100
            ? ProfileCompletionStatus.PENDING_VERIFICATION
            : ProfileCompletionStatus.INCOMPLETE;

      await tx.employeeProfile.update({
        where: { id: existing.id },
        data: {
          ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
          ...(data.gender !== undefined ? { gender: data.gender } : {}),
          encryptedAadhaarNumber: aadhaarCipher,
          aadhaarLast4,
          encryptedPanNumber: panCipher,
          panMasked,
          encryptedUanNumber: uanCipher,
          uanNotApplicable: nextUanNA,
          encryptedPfNumber: pfCipher,
          pfNotApplicable: nextPfNA,
          encryptedEsicNumber: esicCipher,
          esicNotApplicable: nextEsicNA,
          ...(data.phoneNumber !== undefined ? { phoneNumber: data.phoneNumber } : {}),
          ...(data.dateOfBirth !== undefined
            ? { dateOfBirth: data.dateOfBirth ? parseDateISO(data.dateOfBirth) : null }
            : {}),
          ...(data.residentialAddress !== undefined
            ? { residentialAddress: data.residentialAddress || null }
            : {}),
          ...(data.designation !== undefined ? { designation: data.designation || null } : {}),
          ...(data.department !== undefined ? { department: data.department || null } : {}),
          ...(data.dateOfJoining !== undefined
            ? { dateOfJoining: data.dateOfJoining ? parseDateISO(data.dateOfJoining) : existing.dateOfJoining }
            : {}),
          reportingManagerId: nextReportingManagerId,
          profileCompletionPercent: completion,
          profileCompletionStatus: nextProfileStatus,
          ...(isAccountApproved && !existing.kycVerifiedAt ? { kycVerifiedAt: new Date() } : {}),
        },
      });

      await createNotification({
        userId: auth.userId,
        notificationType: 'PROFILE_UPDATED',
        title: 'Profile Saved',
        message: 'Your updated profile details were encrypted and saved successfully.',
        linkPath: '/employee/dashboard?tab=profile',
        tx,
      });

      await recordAuditLog({
        performedBy: auth.userId,
        action: 'PROFILE_UPDATED',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: existing.id,
        newValue: { updatedFields: Object.keys(data), completion },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'profile.updated',
      employeeId: existing.id,
      managerId: nextReportingManagerId,
      targetUserId: auth.userId,
    });

    res.json({
      message: 'Profile changes saved successfully.',
      requiresAdminVerification: false,
    });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

/**
 * PUT /api/employee/profile
 * Encrypts Aadhaar, PAN, UAN, PF & Bank Account Number cleanly with AES-256-GCM.
 * Changes to already-verified bank details, sensitive IDs, or reporting manager
 * are routed through ProfileChangeRequest for Admin verification before taking effect.
 */
router.put('/profile', async (req, res, next) => {
  try {
    const allowEdit = await getSettingValue('ALLOW_EMPLOYEE_PROFILE_EDIT');
    if (allowEdit === 'false') {
      res.status(403).json({
        error: 'Employee self-service profile editing is currently disabled by the administrator.',
      });
      return;
    }

    const parsed = employeeProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation error.' });
      return;
    }

    const auth = req.auth!;
    const data = parsed.data;

    const existing = await prisma.employeeProfile.findUnique({
      where: { userId: auth.userId },
      include: { bankDetails: true, user: { select: { accountStatus: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    // Reporting manager assignment is Admin-controlled once assigned; allow initial selection only if unassigned & active
    let nextReportingManagerId = existing.reportingManagerId;
    if (!existing.reportingManagerId && data.reportingManagerId && auth.accountStatus === AccountStatus.ACTIVE) {
      const mgr = await prisma.managerProfile.findFirst({
        where: {
          id: data.reportingManagerId,
          user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null },
        },
      });
      if (!mgr) {
        res.status(400).json({ error: 'Selected reporting manager is not active.' });
        return;
      }
      nextReportingManagerId = mgr.id;
    }

    await prisma.$transaction(async (tx) => {
      const aadhaarCipher = data.aadhaarNumber
        ? encryptField(data.aadhaarNumber)
        : existing.encryptedAadhaarNumber;
      const aadhaarLast4 = data.aadhaarNumber
        ? data.aadhaarNumber.slice(-4)
        : existing.aadhaarLast4;

      const panCipher = data.panNumber ? encryptField(data.panNumber) : existing.encryptedPanNumber;
      const panMasked = data.panNumber ? maskPan(data.panNumber) : existing.panMasked;

      const uanCipher = data.uanNotApplicable
        ? null
        : data.uanNumber
          ? encryptField(data.uanNumber)
          : existing.encryptedUanNumber;

      const pfCipher = data.pfNotApplicable
        ? null
        : data.pfNumber
          ? encryptField(data.pfNumber)
          : existing.encryptedPfNumber;

      const esicCipher = data.esicNotApplicable
        ? null
        : data.esicNumber
          ? encryptField(data.esicNumber)
          : existing.encryptedEsicNumber;

      const bankCipher = data.accountNumber
        ? encryptField(data.accountNumber)
        : existing.bankDetails?.encryptedAccountNumber || null;

      if (!bankCipher && !existing.bankDetails) {
        throw Object.assign(new Error('Bank account number is required for initial profile setup.'), {
          statusCode: 400,
        });
      }

      const bankLast4 = data.accountNumber
        ? data.accountNumber.slice(-4)
        : existing.bankDetails?.accountLast4 || '';

      const isAccountApproved = existing.user.accountStatus === AccountStatus.ACTIVE;

      await tx.employeeBankDetail.upsert({
        where: { employeeId: existing.id },
        create: {
          employeeId: existing.id,
          accountHolderName: data.accountHolderName,
          bankName: data.bankName,
          encryptedAccountNumber: bankCipher!,
          accountLast4: bankLast4,
          ifscCode: data.ifscCode,
          ...(data.branchName !== undefined ? { branchName: data.branchName || null } : {}),
          ...(data.accountType !== undefined ? { accountType: data.accountType || null } : {}),
          verificationStatus: isAccountApproved
            ? VerificationStatus.VERIFIED
            : VerificationStatus.PENDING,
        },
        update: {
          accountHolderName: data.accountHolderName,
          bankName: data.bankName,
          ...(data.accountNumber
            ? { encryptedAccountNumber: bankCipher!, accountLast4: bankLast4 }
            : {}),
          ifscCode: data.ifscCode,
          ...(data.branchName !== undefined ? { branchName: data.branchName || null } : {}),
          ...(data.accountType !== undefined ? { accountType: data.accountType || null } : {}),
          ...(isAccountApproved ? { verificationStatus: VerificationStatus.VERIFIED } : {}),
        },
      });

      const completion = computeCompletionPercent({
        fullName: data.fullName,
        gender: data.gender,
        hasAadhaar: Boolean(aadhaarCipher),
        hasPan: Boolean(panCipher),
        phoneNumber: data.phoneNumber,
        hasUan: Boolean(uanCipher),
        uanNotApplicable: Boolean(data.uanNotApplicable),
        hasPf: Boolean(pfCipher),
        pfNotApplicable: Boolean(data.pfNotApplicable),
        dateOfJoining: data.dateOfJoining ? parseDateISO(data.dateOfJoining) : existing.dateOfJoining,
        hasManager: Boolean(nextReportingManagerId),
        hasBank: true,
      });

      const nextProfileStatus =
        isAccountApproved && completion === 100
          ? ProfileCompletionStatus.VERIFIED
          : completion === 100
            ? ProfileCompletionStatus.PENDING_VERIFICATION
            : ProfileCompletionStatus.INCOMPLETE;

      await tx.employeeProfile.update({
        where: { id: existing.id },
        data: {
          fullName: data.fullName,
          gender: data.gender,
          encryptedAadhaarNumber: aadhaarCipher,
          aadhaarLast4,
          encryptedPanNumber: panCipher,
          panMasked,
          encryptedUanNumber: uanCipher,
          uanNotApplicable: Boolean(data.uanNotApplicable),
          encryptedPfNumber: pfCipher,
          pfNotApplicable: Boolean(data.pfNotApplicable),
          encryptedEsicNumber: esicCipher,
          esicNotApplicable: Boolean(data.esicNotApplicable),
          phoneNumber: data.phoneNumber,
          ...(data.dateOfBirth !== undefined
            ? { dateOfBirth: data.dateOfBirth ? parseDateISO(data.dateOfBirth) : null }
            : {}),
          ...(data.residentialAddress !== undefined
            ? { residentialAddress: data.residentialAddress || null }
            : {}),
          ...(data.profilePhotoUrl !== undefined
            ? { profilePhotoUrl: data.profilePhotoUrl || null }
            : {}),
          ...(data.aadhaarDocUrl !== undefined
            ? { aadhaarDocUrl: data.aadhaarDocUrl || null }
            : {}),
          ...(data.aadhaarDocName !== undefined
            ? { aadhaarDocName: data.aadhaarDocName || null }
            : {}),
          ...(data.panDocUrl !== undefined ? { panDocUrl: data.panDocUrl || null } : {}),
          ...(data.panDocName !== undefined ? { panDocName: data.panDocName || null } : {}),
          ...(data.designation !== undefined ? { designation: data.designation || null } : {}),
          ...(data.department !== undefined ? { department: data.department || null } : {}),
          dateOfJoining: data.dateOfJoining
            ? parseDateISO(data.dateOfJoining)
            : existing.dateOfJoining,
          reportingManagerId: nextReportingManagerId,
          profileCompletionPercent: completion,
          profileCompletionStatus: nextProfileStatus,
          ...(isAccountApproved && !existing.kycVerifiedAt ? { kycVerifiedAt: new Date() } : {}),
        },
      });

      await createNotification({
        userId: auth.userId,
        notificationType: 'PROFILE_UPDATED',
        title: 'Profile Saved',
        message: 'Your profile details were encrypted and saved successfully.',
        linkPath: '/employee/dashboard?tab=profile',
        tx,
      });

      await recordAuditLog({
        performedBy: auth.userId,
        action: 'PROFILE_UPDATED',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: existing.id,
        newValue: { fullName: data.fullName, completion },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'profile.updated',
      employeeId: existing.id,
      managerId: nextReportingManagerId,
      targetUserId: auth.userId,
    });

    res.json({
      message: 'Profile saved successfully.',
      requiresAdminVerification: false,
    });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

const docMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPEG, WebP, or PDF files up to 2MB are supported.'));
    }
  },
});

router.post('/documents/upload', docMemoryUpload.single('file'), async (req, res, next) => {
  try {
    const docType = String(req.body?.docType || '').trim();
    if (!['photo', 'aadhaar', 'pan'].includes(docType)) {
      res.status(400).json({ error: 'docType must be photo, aadhaar, or pan.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a file to upload.' });
      return;
    }
    if (docType === 'photo') {
      const allowPhoto = await getSettingValue('ALLOW_EMPLOYEE_PHOTO_UPLOAD');
      if (allowPhoto === 'false') {
        res.status(403).json({
          error: 'Profile photo uploads are currently disabled by the administrator.',
        });
        return;
      }
      if (req.file.mimetype === 'application/pdf') {
        res.status(400).json({ error: 'Profile photograph must be an image (PNG, JPEG, or WebP).' });
        return;
      }
    }

    const existing = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
      select: { id: true, reportingManagerId: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const dataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const safeName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);

    await prisma.employeeProfile.update({
      where: { id: existing.id },
      data:
        docType === 'photo'
          ? { profilePhotoUrl: dataUrl }
          : docType === 'aadhaar'
            ? { aadhaarDocUrl: dataUrl, aadhaarDocName: safeName }
            : { panDocUrl: dataUrl, panDocName: safeName },
    });

    await recordAuditLog({
      performedBy: req.auth!.userId,
      action: 'EMPLOYEE_DOCUMENT_UPLOADED',
      entityType: 'EMPLOYEE_PROFILE',
      entityId: existing.id,
      newValue: { docType, fileName: safeName },
      ipAddress: req.ip,
    });

    publishPortalEvent({
      type: 'profile.updated',
      employeeId: existing.id,
      managerId: existing.reportingManagerId,
      targetUserId: req.auth!.userId,
    });

    res.json({
      message: 'Document uploaded and saved securely.',
      docType,
      fileName: safeName,
      url: dataUrl,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/employee/work-logs
 */
router.get('/work-logs', requireActiveAccount, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const profile = await prisma.employeeProfile.findUnique({ where: { userId: auth.userId } });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const period = typeof req.query.period === 'string' && req.query.period ? req.query.period : undefined;
    const from = typeof req.query.from === 'string' && req.query.from ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? req.query.to : undefined;
    const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : undefined;

    let dateFilter: Prisma.DateTimeFilter | undefined;
    if (from !== undefined || to !== undefined || month !== undefined || (period && period !== 'all')) {
      const { start, end } = resolveEmployeePeriodRange({ period, from, to, month }, profile.dateOfJoining);
      dateFilter = { gte: start, lte: end };
    }

    const [workLogs, approvedLeaves] = await Promise.all([
      prisma.workLog.findMany({
        where: {
          employeeId: profile.id,
          ...(status && Object.values(WorkLogApprovalStatus).includes(status as WorkLogApprovalStatus)
            ? { approvalStatus: status as WorkLogApprovalStatus }
            : {}),
          ...(dateFilter ? { workDate: dateFilter } : {}),
        },
        include: {
          reportingManager: { select: { fullName: true } },
          history: { orderBy: { createdAt: 'desc' }, take: 8 },
        },
        orderBy: { workDate: 'desc' },
      }),
      prisma.leaveRequest.findMany({
        where: {
          employeeId: profile.id,
          status: LeaveRequestStatus.APPROVED,
          ...(dateFilter?.gte && dateFilter?.lte
            ? { fromDate: { lte: dateFilter.lte as Date }, toDate: { gte: dateFilter.gte as Date } }
            : {}),
        },
        orderBy: { fromDate: 'desc' },
      }),
    ]);

    res.json({
      workLogs: workLogs.map((w) => ({
        ...w,
        workDate: formatDateISO(w.workDate),
        hoursWorked: Number(w.hoursWorked).toFixed(2),
        hasAttachment: Boolean(w.attachmentPath),
      })),
      approvedLeaves: approvedLeaves.map((l) => ({
        id: l.id,
        leaveType: l.leaveType,
        fromDate: formatDateISO(l.fromDate),
        toDate: formatDateISO(l.toDate),
        durationType: l.durationType,
        totalDays: Number(l.totalDays),
        reason: l.reason,
      })),
    });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

/**
 * POST /api/employee/work-logs
 * Supports action = 'DRAFT' | 'SUBMIT', optional shift timing auto-calculation, and optional attachment.
 */
router.post(
  '/work-logs',
  requireActiveAccount,
  attachmentUpload.single('attachment'),
  async (req, res, next) => {
    try {
      const parsed = workLogInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed.' });
        return;
      }

      const action = req.body?.action === 'SUBMIT' ? 'SUBMIT' : 'DRAFT';
      const { workDate, startTime, endTime, breakMinutes, workDescription, remarks, projectName } =
        parsed.data;
      const computedHours =
        startTime && endTime
          ? computeHoursFromTimes(startTime, endTime, breakMinutes ?? 0)
          : Number(parsed.data.hoursWorked);

      const maxHoursPerDay = await getNumericSetting('WORK_MAX_HOURS_PER_DAY', 24);
      if (computedHours > maxHoursPerDay) {
        res.status(400).json({
          error: `Working hours cannot exceed the configured maximum of ${maxHoursPerDay} hours per day.`,
        });
        return;
      }

      if (isFutureKolkataDate(workDate)) {
        res.status(400).json({
          error: 'Future-date work entries are not permitted (Asia/Kolkata time).',
        });
        return;
      }

      const auth = req.auth!;
      const profile = await prisma.employeeProfile.findUnique({
        where: { userId: auth.userId },
        include: { reportingManager: { include: { user: { select: { id: true, email: true } } } } },
      });

      if (!profile) {
        res.status(404).json({ error: 'Employee profile not found.' });
        return;
      }

      if (action === 'SUBMIT' && !profile.reportingManagerId) {
        res.status(400).json({
          error:
            'An Admin-confirmed reporting manager is required before submitting work hours for approval.',
        });
        return;
      }

      const parsedDate = parseDateISO(workDate);

      const existing = await prisma.workLog.findUnique({
        where: { employeeId_workDate: { employeeId: profile.id, workDate: parsedDate } },
      });

      if (existing) {
        res.status(409).json({
          error: `A work log already exists for ${workDate}. Edit the existing entry instead of creating a duplicate.`,
        });
        return;
      }

      const conflictingFullLeave = await prisma.leaveRequest.findFirst({
        where: {
          employeeId: profile.id,
          status: LeaveRequestStatus.APPROVED,
          durationType: LeaveDurationType.FULL_DAY,
          fromDate: { lte: parsedDate },
          toDate: { gte: parsedDate },
        },
      });
      if (conflictingFullLeave) {
        res.status(409).json({
          error: `Cannot submit a full-day work log on ${workDate} because you have an approved Full Day leave.`,
        });
        return;
      }

      const targetStatus =
        action === 'SUBMIT'
          ? WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL
          : WorkLogApprovalStatus.DRAFT;

      const created = await prisma.$transaction(async (tx) => {
        const log = await tx.workLog.create({
          data: {
            employeeId: profile.id,
            reportingManagerId: profile.reportingManagerId,
            workDate: parsedDate,
            startTime: startTime || null,
            endTime: endTime || null,
            breakMinutes: breakMinutes ?? 0,
            hoursWorked: new Prisma.Decimal(computedHours.toFixed(2)),
            workDescription,
            remarks: remarks || null,
            projectName: projectName || null,
            attachmentPath: serializeUploadedAttachment(req.file),
            attachmentName: req.file ? req.file.originalname : null,
            approvalStatus: targetStatus,
            paymentStatus: WorkLogPaymentStatus.UNPAID,
            submittedAt: action === 'SUBMIT' ? new Date() : null,
          },
        });

        await tx.workLogHistory.create({
          data: {
            workLogId: log.id,
            action: action === 'SUBMIT' ? 'CREATED_AND_SUBMITTED' : 'SAVED_DRAFT',
            previousStatus: null,
            newStatus: targetStatus,
            newData: {
              workDate,
              startTime: startTime || null,
              endTime: endTime || null,
              breakMinutes: breakMinutes ?? 0,
              hoursWorked: computedHours,
              projectName: projectName || null,
            },
            performedBy: auth.userId,
          },
        });

        if (action === 'SUBMIT') {
          if (profile.reportingManager?.user) {
            await createNotification({
              userId: profile.reportingManager.user.id,
              notificationType: 'WORK_LOG_SUBMITTED',
              title: 'New Work Log Approval Request',
              message: `${profile.fullName} submitted ${computedHours.toFixed(2)} hrs for ${workDate}.`,
              relatedRecordId: log.id,
              linkPath: '/manager/dashboard?tab=pending',
              emailTo: profile.reportingManager.user.email,
              tx,
            });
          }

          const admins = await tx.user.findMany({
            where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
            select: { id: true },
          });
          for (const admin of admins) {
            await createNotification({
              userId: admin.id,
              notificationType: 'WORK_LOG_SUBMITTED',
              title: 'Employee Work Log Submitted',
              message: `${profile.fullName} submitted ${computedHours.toFixed(2)} hrs for ${workDate}.`,
              relatedRecordId: log.id,
              linkPath: '/admin/dashboard?tab=worklogs',
              tx,
            });
          }
        }

        return log;
      });

      publishPortalEvent({
        type: 'worklog.updated',
        employeeId: created.employeeId,
        managerId: created.reportingManagerId,
        targetUserId: auth.userId,
        entityId: created.id,
      });

      res.status(201).json({
        workLog: {
          ...created,
          workDate: formatDateISO(created.workDate),
          hoursWorked: Number(created.hoursWorked).toFixed(2),
          hasAttachment: Boolean(created.attachmentPath),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/employee/work-logs/:id
 */
router.put(
  '/work-logs/:id',
  requireActiveAccount,
  attachmentUpload.single('attachment'),
  async (req, res, next) => {
    try {
      const parsed = workLogInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed.' });
        return;
      }

      const { workDate, startTime, endTime, breakMinutes, workDescription, remarks, projectName } =
        parsed.data;
      const computedHours =
        startTime && endTime
          ? computeHoursFromTimes(startTime, endTime, breakMinutes ?? 0)
          : Number(parsed.data.hoursWorked);

      const [maxHoursPerDay, allowEditPrev] = await Promise.all([
        getNumericSetting('WORK_MAX_HOURS_PER_DAY', 24),
        getSettingValue('WORK_ALLOW_EDIT_PREVIOUS_LOGS'),
      ]);
      if (computedHours > maxHoursPerDay) {
        res.status(400).json({
          error: `Working hours cannot exceed the configured maximum of ${maxHoursPerDay} hours per day.`,
        });
        return;
      }
      if (allowEditPrev === 'false' && workDate < getTodayKolkataISO()) {
        res.status(403).json({
          error: 'Editing previous-date work logs is currently disabled by the administrator.',
        });
        return;
      }

      if (isFutureKolkataDate(workDate)) {
        res.status(400).json({ error: 'Future-date work entries are not permitted.' });
        return;
      }

      const auth = req.auth!;
      const profile = await prisma.employeeProfile.findUnique({
        where: { userId: auth.userId },
        include: { reportingManager: { include: { user: { select: { id: true, email: true } } } } },
      });
      if (!profile) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }

      const existing = await prisma.workLog.findUnique({
        where: { id: String(req.params.id) },
        include: { payrollItem: true },
      });
      if (!existing || existing.employeeId !== profile.id) {
        res.status(404).json({ error: 'Work log not found.' });
        return;
      }

      const wasPaid = existing.paymentStatus !== WorkLogPaymentStatus.UNPAID;
      const wasApproved =
        existing.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
        existing.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
        existing.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED;

      const action = req.body?.action === 'SUBMIT' ? 'SUBMIT' : req.body?.action === 'DRAFT' ? 'DRAFT' : undefined;
      const wasPending = existing.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL;
      const wasReturnedOrRejected =
        existing.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
        existing.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED ||
        existing.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION;

      let nextStatus = existing.approvalStatus;
      if (action === 'SUBMIT' || wasApproved || wasPaid) {
        if (!profile.reportingManagerId) {
          res.status(400).json({ error: 'Reporting manager must be assigned before submitting.' });
          return;
        }
        nextStatus =
          action === 'DRAFT' && !wasPaid
            ? WorkLogApprovalStatus.DRAFT
            : WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL;
      } else if (action === 'DRAFT' || wasReturnedOrRejected) {
        nextStatus = WorkLogApprovalStatus.DRAFT;
      }

      const newParsedDate = parseDateISO(workDate);

      if (formatDateISO(existing.workDate) !== workDate) {
        const collision = await prisma.workLog.findUnique({
          where: { employeeId_workDate: { employeeId: profile.id, workDate: newParsedDate } },
        });
        if (collision) {
          res.status(409).json({ error: `Another work log already exists for ${workDate}.` });
          return;
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const log = await tx.workLog.update({
          where: { id: existing.id },
          data: {
            workDate: newParsedDate,
            reportingManagerId: profile.reportingManagerId,
            startTime: startTime || null,
            endTime: endTime || null,
            breakMinutes: breakMinutes ?? 0,
            hoursWorked: new Prisma.Decimal(computedHours.toFixed(2)),
            workDescription,
            remarks: remarks || null,
            projectName: projectName || null,
            ...(req.file
              ? { attachmentPath: serializeUploadedAttachment(req.file), attachmentName: req.file.originalname }
              : {}),
            approvalStatus: nextStatus,
            rejectionReason:
              nextStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL
                ? null
                : existing.rejectionReason,
            ...(wasApproved || wasPaid
              ? {
                  managerApprovedAt: null,
                  managerApprovedBy: null,
                  managerRemarks: null,
                  adminApprovedAt: null,
                  adminApprovedBy: null,
                  adminRemarks: null,
                  approvedAt: null,
                  approvedBy: null,
                }
              : {}),
            submittedAt:
              nextStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL
                ? new Date()
                : existing.submittedAt,
          },
        });

        // If an unpaid draft payroll item existed for this re-opened log, remove only the unpaid item
        if (!wasPaid && wasApproved && existing.payrollItem) {
          await tx.payrollItem.delete({ where: { id: existing.payrollItem.id } });
        }

        const historyAction = wasPaid
          ? 'EDITED_PAID_LOG_FOR_ADJUSTMENT'
          : wasApproved
            ? 'EDITED_APPROVED_RESET_APPROVAL'
            : wasPending
              ? 'EDITED_PENDING_RESET_APPROVAL'
              : wasReturnedOrRejected && action === 'SUBMIT'
                ? 'RESUBMITTED_AFTER_REVIEW'
                : action === 'SUBMIT'
                  ? 'SUBMITTED'
                  : 'UPDATED_DRAFT';

        await tx.workLogHistory.create({
          data: {
            workLogId: existing.id,
            action: historyAction,
            previousStatus: existing.approvalStatus,
            newStatus: nextStatus,
            previousData: {
              hoursWorked: existing.hoursWorked.toString(),
              workDescription: existing.workDescription,
            },
            newData: {
              startTime: startTime || null,
              endTime: endTime || null,
              breakMinutes: breakMinutes ?? 0,
              hoursWorked: computedHours,
              workDescription,
              projectName: projectName || null,
            },
            performedBy: auth.userId,
          },
        });

        if (
          (wasPending || wasApproved || wasPaid || nextStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL) &&
          profile.reportingManager?.user
        ) {
          await createNotification({
            userId: profile.reportingManager.user.id,
            notificationType: wasApproved || wasPaid
              ? 'WORK_LOG_EDITED_REAPPROVAL'
              : wasReturnedOrRejected
                ? 'WORK_LOG_RESUBMITTED'
                : 'WORK_LOG_SUBMITTED',
            title:
              wasApproved || wasPaid
                ? 'Approved Work Log Modified — Re-Approval Needed'
                : wasReturnedOrRejected
                  ? 'Work Log Resubmitted'
                  : 'Updated Work Log Needs Review',
            message: `${profile.fullName} updated work log for ${workDate} (${computedHours.toFixed(2)} hrs${wasPaid ? ' · settled payment adjustment review' : ''}).`,
            relatedRecordId: log.id,
            linkPath: '/manager/dashboard?tab=pending',
            tx,
          });
        }

        if (wasApproved || wasPaid) {
          const admins = await tx.user.findMany({
            where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE, deletedAt: null },
            select: { id: true },
          });
          for (const adm of admins) {
            await createNotification({
              userId: adm.id,
              notificationType: 'WORK_LOG_EDITED_REAPPROVAL',
              title: wasPaid
                ? 'Paid Work Log Edited for Adjustment'
                : 'Approved Work Log Modified',
              message: `${profile.fullName} edited ${wasPaid ? 'paid' : 'approved'} work log for ${workDate} (${Number(existing.hoursWorked).toFixed(2)}h → ${computedHours.toFixed(2)}h). Reset to Manager & Admin approval.`,
              relatedRecordId: log.id,
              linkPath: '/admin/dashboard?tab=worklogs',
              tx,
            });
          }
        }

        return log;
      });

      publishPortalEvent({
        type: 'worklog.updated',
        employeeId: updated.employeeId,
        managerId: updated.reportingManagerId,
        targetUserId: auth.userId,
        entityId: updated.id,
      });

      res.json({
        workLog: {
          ...updated,
          workDate: formatDateISO(updated.workDate),
          hoursWorked: Number(updated.hoursWorked).toFixed(2),
          hasAttachment: Boolean(updated.attachmentPath),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/employee/work-logs/:id/submit
 */
router.post('/work-logs/:id/submit', requireActiveAccount, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: auth.userId },
      include: { reportingManager: { include: { user: { select: { id: true, email: true } } } } },
    });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    if (!profile.reportingManagerId) {
      res.status(400).json({ error: 'Assign an active reporting manager before submitting.' });
      return;
    }

    const log = await prisma.workLog.findUnique({ where: { id: String(req.params.id) } });
    if (!log || log.employeeId !== profile.id) {
      res.status(404).json({ error: 'Work log not found.' });
      return;
    }

    const lockedStatuses: WorkLogApprovalStatus[] = [
      WorkLogApprovalStatus.MANAGER_APPROVED,
      WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL,
      WorkLogApprovalStatus.ADMIN_APPROVED,
    ];
    if (lockedStatuses.includes(log.approvalStatus) || log.paymentStatus !== WorkLogPaymentStatus.UNPAID) {
      res.status(409).json({ error: 'This work log cannot be submitted.' });
      return;
    }

    const wasReturned =
      log.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
      log.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED ||
      log.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.workLog.update({
        where: { id: log.id },
        data: {
          reportingManagerId: profile.reportingManagerId,
          approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
          submittedAt: new Date(),
          rejectionReason: null,
        },
      });

      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: wasReturned ? 'RESUBMITTED' : 'SUBMITTED',
          previousStatus: log.approvalStatus,
          newStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
          performedBy: auth.userId,
        },
      });

      if (profile.reportingManager?.user) {
        await createNotification({
          userId: profile.reportingManager.user.id,
          notificationType: wasReturned ? 'WORK_LOG_RESUBMITTED' : 'WORK_LOG_SUBMITTED',
          title: 'Work Log Pending Your Approval',
          message: `${profile.fullName} submitted ${log.hoursWorked} hrs for ${formatDateISO(log.workDate)}.`,
          relatedRecordId: log.id,
          linkPath: '/manager/dashboard?tab=pending',
          tx,
        });
      }

      return saved;
    });

    publishPortalEvent({
      type: 'worklog.updated',
      employeeId: updated.employeeId,
      managerId: updated.reportingManagerId,
      targetUserId: req.auth!.userId,
      entityId: updated.id,
    });

    res.json({
      workLog: {
        ...updated,
        workDate: formatDateISO(updated.workDate),
        hoursWorked: Number(updated.hoursWorked).toFixed(2),
        hasAttachment: Boolean(updated.attachmentPath),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/employee/work-logs/:id/attachment
 */
router.get('/work-logs/:id/attachment', requireActiveAccount, async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({ where: { userId: req.auth!.userId } });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const log = await prisma.workLog.findUnique({ where: { id: String(req.params.id) } });
    if (!log || log.employeeId !== profile.id || !storedAttachmentExists(log.attachmentPath)) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    sendStoredAttachment(res, log.attachmentPath!, log.attachmentName || 'worklog-attachment');
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/employee/work-logs/:id/correction-request
 * Sends a formal correction request for an already-approved (unpaid) work log.
 */
router.post('/work-logs/:id/correction-request', requireActiveAccount, async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      res.status(400).json({ error: 'Please explain the requested correction (at least 5 characters).' });
      return;
    }

    const auth = req.auth!;
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: auth.userId },
      include: { reportingManager: { include: { user: { select: { id: true } } } } },
    });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const log = await prisma.workLog.findUnique({ where: { id: String(req.params.id) } });
    if (!log || log.employeeId !== profile.id) {
      res.status(404).json({ error: 'Work log not found.' });
      return;
    }

    if (log.paymentStatus !== WorkLogPaymentStatus.UNPAID) {
      res.status(409).json({ error: 'Paid work logs are permanently locked.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: 'CORRECTION_REQUESTED',
          previousStatus: log.approvalStatus,
          newStatus: log.approvalStatus,
          performedBy: auth.userId,
          remarks: reason,
        },
      });

      if (profile.reportingManager?.user) {
        await createNotification({
          userId: profile.reportingManager.user.id,
          notificationType: 'WORK_LOG_CORRECTION_REQUESTED',
          title: 'Approved Work Log Correction Request',
          message: `${profile.fullName} requested a correction for ${formatDateISO(log.workDate)}: "${reason}"`,
          relatedRecordId: log.id,
          linkPath: '/manager/dashboard?tab=history',
          tx,
        });
      }

      const admins = await tx.user.findMany({
        where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
        select: { id: true },
      });
      for (const admin of admins) {
        await createNotification({
          userId: admin.id,
          notificationType: 'WORK_LOG_CORRECTION_REQUESTED',
          title: 'Employee Requested Work Log Correction',
          message: `${profile.fullName} requested correction on approved log (${formatDateISO(log.workDate)}): "${reason}"`,
          relatedRecordId: log.id,
          linkPath: '/admin/dashboard?tab=worklogs',
          tx,
        });
      }
    });

    res.json({ message: 'Correction request sent to your reporting manager and Admin.' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/employee/payments
 */
router.get('/payments', requireActiveAccount, async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
      include: {
        salaryRates: { orderBy: { effectiveFrom: 'desc' } },
      },
    });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const fromParam = typeof req.query.from === 'string' && req.query.from ? req.query.from : undefined;
    const toParam = typeof req.query.to === 'string' && req.query.to ? req.query.to : undefined;
    const monthParam = typeof req.query.month === 'string' && req.query.month ? req.query.month : undefined;
    const periodParam = typeof req.query.period === 'string' && req.query.period ? req.query.period : undefined;

    const { start: rangeStart, end: rangeEnd, periodMode } = resolveEmployeePeriodRange(
      { period: periodParam, from: fromParam, to: toParam, month: monthParam },
      profile.dateOfJoining
    );

    const [payments, adminApprovedLogs, pendingPayrolls] = await Promise.all([
      prisma.payment.findMany({
        where: { employeeId: profile.id },
        include: {
          payroll: {
            include: {
              items: { include: { workLog: { select: { workDate: true } } } },
            },
          },
          receipt: true,
        },
        orderBy: { paymentDate: 'desc' },
      }),
      prisma.workLog.findMany({
        where: {
          employeeId: profile.id,
          approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
          workDate: { gte: rangeStart, lte: rangeEnd },
        },
        include: {
          payrollItem: {
            include: {
              payroll: {
                select: {
                  id: true,
                  payrollStatus: true,
                  grossSalary: true,
                  bonus: true,
                  deductions: true,
                },
              },
            },
          },
        },
      }),
      prisma.payrollRecord.findMany({
        where: {
          employeeId: profile.id,
          payrollStatus: { in: [PayrollStatus.CALCULATED, PayrollStatus.PAYMENT_PENDING] },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const totalApprovedHours = sumDecimals(adminApprovedLogs.map((l) => l.hoursWorked));
    const computeApprovedAmount = (l: (typeof adminApprovedLogs)[number]) => {
      if (l.payrollItem) return l.payrollItem.calculatedAmount;
      const rate = findRateForDate(profile.salaryRates, l.workDate);
      return rate ? multiplyHoursAndRate(l.hoursWorked, rate) : new Prisma.Decimal(0);
    };
    const isLogPaid = (l: (typeof adminApprovedLogs)[number]) =>
      l.paymentStatus === WorkLogPaymentStatus.PAID ||
      l.payrollItem?.payroll?.payrollStatus === PayrollStatus.PAID;

    const unpaidApprovedLogs = adminApprovedLogs.filter((l) => !isLogPaid(l));
    const unpaidHours = sumDecimals(unpaidApprovedLogs.map((l) => l.hoursWorked));

    let earnedPaise = toPaise(sumDecimals(adminApprovedLogs.map(computeApprovedAmount)));
    let paidPaise = toPaise(sumDecimals(adminApprovedLogs.filter(isLogPaid).map(computeApprovedAmount)));

    const payrollAllocations = new Map<
      string,
      { inRangePaise: bigint; grossPaise: bigint; netAdjPaise: bigint; isPaid: boolean }
    >();
    for (const l of adminApprovedLogs) {
      const pr = l.payrollItem?.payroll;
      if (!pr || !l.payrollItem) continue;
      const cur = payrollAllocations.get(pr.id) ?? {
        inRangePaise: 0n,
        grossPaise: toPaise(pr.grossSalary),
        netAdjPaise: toPaise(pr.bonus) - toPaise(pr.deductions),
        isPaid: pr.payrollStatus === PayrollStatus.PAID,
      };
      cur.inRangePaise += toPaise(l.payrollItem.calculatedAmount);
      payrollAllocations.set(pr.id, cur);
    }
    for (const alloc of payrollAllocations.values()) {
      if (alloc.netAdjPaise === 0n || alloc.grossPaise <= 0n) continue;
      const adjShare =
        alloc.inRangePaise >= alloc.grossPaise
          ? alloc.netAdjPaise
          : (alloc.netAdjPaise * alloc.inRangePaise) / alloc.grossPaise;
      earnedPaise += adjShare;
      if (alloc.isPaid) paidPaise += adjShare;
    }

    const totalSalaryEarned = fromPaise(earnedPaise > 0n ? earnedPaise : 0n);
    const totalSalaryPaid = fromPaise(paidPaise > 0n ? paidPaise : 0n);
    const pendingPaise = earnedPaise - paidPaise;
    const pendingSalaryBalance = fromPaise(pendingPaise > 0n ? pendingPaise : 0n);

    const filteredPayments =
      periodMode === 'all'
        ? payments
        : payments.filter((p) =>
            p.payroll.items.some(
              (item) => item.workLog.workDate >= rangeStart && item.workLog.workDate <= rangeEnd
            )
          );

    res.json({
      periodRange: {
        mode: periodMode,
        from: formatDateISO(rangeStart),
        to: formatDateISO(rangeEnd),
      },
      currentHourlyRate: profile.salaryRates[0]?.hourlyRate?.toString() || null,
      summary: {
        totalApprovedHours: totalApprovedHours.toFixed(2),
        unpaidApprovedHours: unpaidHours.toFixed(2),
        totalSalaryEarned: totalSalaryEarned.toFixed(2),
        totalSalaryPaid: totalSalaryPaid.toFixed(2),
        pendingSalaryBalance: pendingSalaryBalance.toFixed(2),
      },
      pendingPayrolls: pendingPayrolls.map((pr) => ({
        id: pr.id,
        periodStart: formatDateISO(pr.periodStart),
        periodEnd: formatDateISO(pr.periodEnd),
        totalApprovedHours: pr.totalApprovedHours.toString(),
        grossSalary: pr.grossSalary.toString(),
        bonus: pr.bonus.toString(),
        deductions: pr.deductions.toString(),
        netSalary: pr.netSalary.toString(),
        payrollStatus: pr.payrollStatus,
      })),
      payments: filteredPayments.map((p) => ({
        id: p.id,
        amount: p.amount.toString(),
        paymentMethod: p.paymentMethod,
        transactionReference: p.transactionReference,
        paymentDate: formatDateISO(p.paymentDate),
        remarks: p.remarks,
        payroll: {
          periodStart: formatDateISO(p.payroll.periodStart),
          periodEnd: formatDateISO(p.payroll.periodEnd),
          totalApprovedHours: p.payroll.totalApprovedHours.toString(),
          grossSalary: p.payroll.grossSalary.toString(),
          bonus: p.payroll.bonus.toString(),
          deductions: p.payroll.deductions.toString(),
          netSalary: p.payroll.netSalary.toString(),
        },
        receipt: p.receipt
          ? {
              id: p.receipt.id,
              receiptNumber: p.receipt.receiptNumber,
              generatedAt: p.receipt.generatedAt,
              receiptSnapshot: p.receipt.receiptSnapshot,
            }
          : null,
      })),
    });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

/**
 * GET /api/employee/receipts/:id (JSON snapshot) & /:id/pdf (PDF download/inline)
 */
router.get('/receipts/:id', requireActiveAccount, async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({ where: { userId: req.auth!.userId } });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const receipt = await prisma.paymentReceipt.findUnique({
      where: { id: String(req.params.id) },
      include: { payment: true },
    });

    if (!receipt || receipt.payment.employeeId !== profile.id) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }

    res.json({ receipt });
  } catch (err) {
    next(err);
  }
});

router.get('/receipts/:id/pdf', requireActiveAccount, async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({ where: { userId: req.auth!.userId } });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const receipt = await prisma.paymentReceipt.findUnique({
      where: { id: String(req.params.id) },
      include: { payment: true },
    });

    if (!receipt || receipt.payment.employeeId !== profile.id) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }

    const disposition = req.query.inline === 'true' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${receipt.receiptNumber}.pdf"`
    );

    if (process.env.CLOUDFLARE_WORKER === 'true' || !fs.existsSync(receipt.receiptFilePath)) {
      if (!receipt.receiptSnapshot) {
        res.status(404).json({ error: 'Receipt PDF file is unavailable.' });
        return;
      }
      const pdfBuffer = await generateSalaryReceiptPDFBuffer(
        receipt.receiptSnapshot as unknown as ReceiptSnapshotData
      );
      res.send(pdfBuffer);
      return;
    }

    fs.createReadStream(receipt.receiptFilePath).pipe(res);
  } catch (err) {
    next(err);
  }
});

router.get('/salary-slips', requireActiveAccount, async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
      select: { id: true },
    });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const month = req.query.month ? Number(req.query.month) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;

    const slips = await prisma.salarySlip.findMany({
      where: {
        employeeId: profile.id,
        status: 'FINALIZED',
        ...(month && Number.isInteger(month) ? { salaryMonth: month } : {}),
        ...(year && Number.isInteger(year) ? { salaryYear: year } : {}),
      },
      orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      salarySlips: slips.map((s) => ({
        id: s.id,
        slipNumber: s.slipNumber,
        salaryMonth: s.salaryMonth,
        salaryYear: s.salaryYear,
        periodStart: formatDateISO(s.periodStart),
        periodEnd: formatDateISO(s.periodEnd),
        approvedHours: Number(s.approvedHours),
        overtimeHours: Number(s.overtimeHours),
        grossEarnings: Number(s.grossEarnings),
        lateCutting: Number(s.lateCutting),
        adjustedEarnings: Number(s.adjustedEarnings),
        totalDeductions: Number(s.totalDeductions),
        netPayableSalary: Number(s.netPayableSalary),
        amountPaid: Number(s.amountPaid),
        outstandingBalance: Number(s.outstandingBalance),
        paymentStatus: s.paymentStatus,
        slipSnapshot: s.slipSnapshot,
        finalizedAt: s.finalizedAt ? s.finalizedAt.toISOString() : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/salary-slips/:id', requireActiveAccount, async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
      select: { id: true },
    });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const slip = await prisma.salarySlip.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!slip || slip.employeeId !== profile.id || slip.status !== 'FINALIZED') {
      res.status(404).json({ error: 'Salary slip not found.' });
      return;
    }

    res.json({
      salarySlip: {
        ...slip,
        periodStart: formatDateISO(slip.periodStart),
        periodEnd: formatDateISO(slip.periodEnd),
        approvedHours: Number(slip.approvedHours),
        overtimeHours: Number(slip.overtimeHours),
        grossEarnings: Number(slip.grossEarnings),
        lateCutting: Number(slip.lateCutting),
        adjustedEarnings: Number(slip.adjustedEarnings),
        totalDeductions: Number(slip.totalDeductions),
        netPayableSalary: Number(slip.netPayableSalary),
        amountPaid: Number(slip.amountPaid),
        outstandingBalance: Number(slip.outstandingBalance),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/salary-slips/:id/pdf', requireActiveAccount, async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
      select: { id: true },
    });
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const slip = await prisma.salarySlip.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!slip || slip.employeeId !== profile.id || slip.status !== 'FINALIZED') {
      res.status(404).json({ error: 'Salary slip not found.' });
      return;
    }

    const snapshot = slip.slipSnapshot as unknown as SalarySlipSnapshot;
    const pdfBuffer = await generateSalarySlipPdfBuffer(snapshot);
    const filename = buildSalarySlipFilename(snapshot);

    await recordAuditLog({
      performedBy: req.auth!.userId,
      action: 'EMPLOYEE_DOWNLOADED_SALARY_SLIP',
      entityType: 'SALARY_SLIP',
      entityId: slip.id,
      ipAddress: req.ip,
    });

    const disposition = req.query.inline === 'true' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
