import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import PDFDocument from 'pdfkit';
import { hashPassword, verifyPassword } from '../utils/password.js';
import {
  sendStoredAttachment,
  serializeUploadedAttachment,
  storedAttachmentExists,
} from '../utils/attachments.js';
import { z } from 'zod';
import {
  AccountStatus,
  ChangeApprovalStatus,
  LeaveRequestStatus,
  LeaveType,
  PayrollStatus,
  Prisma,
  ProfileCompletionStatus,
  Role,
  VerificationStatus,
  WorkLogApprovalStatus,
  WorkLogPaymentStatus,
} from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { requireAuth, requirePasswordChanged, requireRole, requireSuperAdmin } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { sendMail, sendTransactionalEmail } from '../services/mailer.js';
import {
  getAdminSettingsPayload,
  getOtpAnalyticsAndEmployees,
  getSettingValue,
  SENSITIVE_SECURITY_KEYS,
  validateSettingPair,
} from '../services/settingsService.js';
import { createNotification } from '../services/notifications.js';
import { generateSalaryReceiptPDF, ReceiptSnapshotData } from '../services/pdfReceipt.js';
import { computeEmployeeFinancialDetail } from '../services/financeService.js';
import { computeEmployeeLeaveBalance } from '../services/leaveService.js';
import { publishPortalEvent } from '../services/realtime.js';
import {
  decryptField,
  encryptField,
  generateRandomToken,
  generateTemporaryPassword,
  hashToken,
  maskAccountNumber,
  maskIdentifier,
  maskPan,
} from '../utils/crypto.js';
import {
  formatDateISO,
  parseDateISO,
  resolveDateRange,
} from '../utils/dates.js';
import { fromPaise, multiplyHoursAndRate, sumDecimals, toPaise } from '../utils/money.js';
import {
  adminCreateEmployeeSchema,
  managerCreateSchema,
  markSalaryPaidSchema,
  payrollCalculateSchema,
  recordPaymentSchema,
  salaryRateSchema,
} from '../utils/validators.js';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads/payment-proofs');
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch {
  // Read-only filesystem in edge/serverless runtimes
}

const upload = multer({
  storage:
    process.env.CLOUDFLARE_WORKER === 'true'
      ? multer.memoryStorage()
      : multer.diskStorage({
          destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
          filename: (_req, file, cb) => {
            const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 8);
            cb(null, `proof_${Date.now()}_${generateRandomToken(6)}${ext}`);
          },
        }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    cb(null, allowed.includes(file.mimetype));
  },
});

const router = Router();
router.use(requireAuth, requireRole(Role.ADMIN), requirePasswordChanged);

/**
 * Helper: finds the historical hourly salary rate applicable on a specific work date.
 */
function findApplicableRateForDate(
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

/**
 * GET /api/admin/overview
 * Synchronized with buildAdminReportsData so Control Tower & Reports & Analytics
 * share identical paise-accurate, historical-rate, Asia/Kolkata calculations.
 */
router.get('/overview', async (req, res, next) => {
  try {
    const report = await buildAdminReportsData(req.query as Record<string, unknown>);
    const pendingLeaveRequests = await prisma.leaveRequest.count({
      where: {
        status: {
          in: [
            LeaveRequestStatus.PENDING_ADMIN_APPROVAL,
            LeaveRequestStatus.PENDING_MANAGER_APPROVAL,
          ],
        },
        employee: { user: { deletedAt: null } },
      },
    });

    res.json({
      period: report.period,
      metrics: {
        totalEmployees: report.employeeAnalytics.totalEmployees,
        activeEmployees: report.employeeAnalytics.activeEmployees,
        inactiveEmployees: report.employeeAnalytics.inactiveEmployees,
        pendingEmployees: report.employeeAnalytics.pendingEmployees,
        kycVerifiedEmployees: report.employeeAnalytics.kycVerifiedEmployees,
        totalManagers: report.employeeAnalytics.totalManagers,
        activeManagers: report.employeeAnalytics.activeManagers,
        pendingWorkApprovals:
          report.hoursAnalytics.pendingManagerLogsCount +
          report.hoursAnalytics.pendingAdminLogsCount,
        pendingManagerApprovals: report.hoursAnalytics.pendingManagerLogsCount,
        awaitingAdminApproval: report.hoursAnalytics.pendingAdminLogsCount,
        totalWorkingHours: report.hoursAnalytics.totalSubmittedHours,
        managerApprovedHours: report.hoursAnalytics.managerApprovedHours,
        adminApprovedHours: report.hoursAnalytics.adminApprovedHours,
        totalApprovedHours: report.hoursAnalytics.adminApprovedHours,
        pendingApprovalHours: (
          Number(report.hoursAnalytics.pendingManagerApprovalHours) +
          Number(report.hoursAnalytics.pendingAdminApprovalHours)
        ).toFixed(2),
        totalWorkingDays: report.hoursAnalytics.totalWorkingDays,
        totalSalaryEarned: report.salaryAnalytics.totalSalaryEarned,
        totalPaidSalary: report.salaryAnalytics.totalSalaryPaid,
        pendingSalaryBalance: report.salaryAnalytics.totalPendingSalary,
        monthlyPayrollAmount: report.salaryAnalytics.totalSalaryPaid,
        pendingSalaryPayments: report.salaryAnalytics.pendingPaymentsCount,
        completedSalaryPayments: report.salaryAnalytics.completedPaymentsCount,
        pendingLeaveRequests,
      },
      charts: {
        monthlyTrend: report.charts.monthlyTrend.slice(-6).map((m) => ({
          month: m.month,
          workHours: m.approvedHours,
          approvedHours: m.approvedHours,
          pendingHours: m.pendingHours,
          payrollAmount: m.salaryPaid,
          salaryEarned: m.salaryEarned,
          salaryPaid: m.salaryPaid,
          salaryPending: m.salaryPending,
        })),
        employeePerformance: report.charts.employeeWise.slice(0, 8).map((e) => ({
          name: e.fullName,
          hours: e.adminApprovedHours,
          salaryEarned: e.salaryEarned,
          salaryPaid: e.salaryPaid,
          pendingSalary: e.pendingSalary,
        })),
        managerActivity: report.charts.managerActivity.map((m) => ({
          name: m.managerName,
          approved: m.approvedLogs,
          pending: m.pendingLogs,
          rejected: m.rejectedLogs,
        })),
        salaryComparison: report.charts.salaryComparison,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * EMPLOYEES CRUD
 */
router.get('/employees', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();

    const employees = await prisma.employeeProfile.findMany({
      where: {
        user: {
          deletedAt: null,
          ...(status && Object.values(AccountStatus).includes(status as AccountStatus)
            ? { accountStatus: status as AccountStatus }
            : {}),
        },
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { employeeCode: { contains: search, mode: 'insensitive' } },
                { user: { email: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            accountStatus: true,
            emailVerifiedAt: true,
            failedLoginAttempts: true,
            lockedUntil: true,
          },
        },
        reportingManager: { select: { id: true, fullName: true, managerCode: true } },
        bankDetails: { select: { bankName: true, accountLast4: true, verificationStatus: true } },
        salaryRates: { orderBy: { effectiveFrom: 'desc' }, take: 1 },
        profileChangeRequests: { where: { approvalStatus: ChangeApprovalStatus.PENDING } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      employees: employees.map((emp) => ({
        id: emp.id,
        userId: emp.userId,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.user.email,
        accountStatus: emp.user.accountStatus,
        emailVerified: Boolean(emp.user.emailVerifiedAt),
        phoneNumber: emp.phoneNumber || '',
        designation: emp.designation || '',
        department: emp.department || '',
        dateOfJoining: emp.dateOfJoining ? formatDateISO(emp.dateOfJoining) : '',
        reportingManagerId: emp.reportingManagerId || '',
        pendingReportingManagerId: emp.pendingReportingManagerId || '',
        reportingManager: emp.reportingManager,
        aadhaarMasked: emp.aadhaarLast4 ? `XXXX-XXXX-${emp.aadhaarLast4}` : null,
        panMasked: emp.panMasked || null,
        uanMasked: emp.encryptedUanNumber
          ? maskIdentifier(decryptField(emp.encryptedUanNumber), 4)
          : emp.uanNotApplicable
            ? 'Not Applicable'
            : null,
        pfMasked: emp.encryptedPfNumber
          ? maskIdentifier(decryptField(emp.encryptedPfNumber), 4)
          : emp.pfNotApplicable
            ? 'Not Applicable'
            : null,
        bankDetails: emp.bankDetails
          ? {
              bankName: emp.bankDetails.bankName,
              accountMasked: maskAccountNumber(emp.bankDetails.accountLast4),
              verificationStatus: emp.bankDetails.verificationStatus,
            }
          : null,
        currentHourlyRate: emp.salaryRates[0]?.hourlyRate?.toString() || null,
        profileCompletionPercent: emp.profileCompletionPercent,
        profileCompletionStatus: emp.profileCompletionStatus,
        pendingChangeCount: emp.profileChangeRequests.length,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/employees', async (req, res, next) => {
  try {
    const parsed = adminCreateEmployeeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed.' });
      return;
    }

    const data = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const tempPassword = generateTemporaryPassword();
    const passwordHash = await hashPassword(tempPassword);

    const created = await prisma.$transaction(async (tx) => {
      const count = await tx.employeeProfile.count();
      const employeeCode = `LCAP-EMP-${String(count + 1).padStart(4, '0')}`;

      const user = await tx.user.create({
        data: {
          email: data.email,
          passwordHash,
          role: Role.EMPLOYEE,
          accountStatus: data.accountStatus as AccountStatus,
          emailVerifiedAt: new Date(),
        },
      });

      const emp = await tx.employeeProfile.create({
        data: {
          userId: user.id,
          employeeCode,
          fullName: data.fullName,
          phoneNumber: data.phoneNumber || null,
          designation: data.designation,
          department: data.department,
          dateOfJoining: parseDateISO(data.dateOfJoining),
          reportingManagerId: data.reportingManagerId || null,
        },
      });

      if (data.reportingManagerId) {
        await tx.managerAssignment.create({
          data: {
            employeeId: emp.id,
            managerId: data.reportingManagerId,
            assignedBy: req.auth!.userId,
          },
        });
      }

      if (data.hourlyRate) {
        await tx.salaryRate.create({
          data: {
            employeeId: emp.id,
            hourlyRate: new Prisma.Decimal(data.hourlyRate.toFixed(2)),
            currency: 'INR',
            effectiveFrom: parseDateISO(data.dateOfJoining),
            createdBy: req.auth!.userId,
          },
        });
      }

      const rawResetToken = generateRandomToken(32);
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawResetToken),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      await createNotification({
        userId: user.id,
        notificationType: 'ACCOUNT_ACTIVATED',
        title: 'Welcome to LCAPTECH Employee Portal',
        message: 'Your employee account has been created by Admin. Set your password via the activation link.',
        linkPath: '/employee/dashboard',
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_CREATED_EMPLOYEE',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: emp.id,
        newValue: { email: data.email, employeeCode, designation: data.designation },
        ipAddress: req.ip,
        tx,
      });

      return { emp, rawResetToken };
    });

    const resetUrl = `${env.appUrl}/reset-password?token=${created.rawResetToken}`;
    const mailRes = await sendMail({
      to: data.email,
      subject: 'Your LCAPTECH Employee Account is Ready',
      text: `Hello ${data.fullName},\n\nAn LCAPTECH Admin created your employee account (${created.emp.employeeCode}).\nSet your password here:\n${resetUrl}`,
    });

    res.status(201).json({
      employee: created.emp,
      ...(env.isProduction || mailRes.delivered ? {} : { devActivationLink: resetUrl }),
    });
  } catch (err) {
    next(err);
  }
});

const SENSITIVE_ACCESS_TTL_MS = 60 * 60 * 1000;

function isSensitiveSessionActive(req: { auth?: { sensitiveAccessVerifiedAt?: Date } }): boolean {
  const verifiedAt = req.auth?.sensitiveAccessVerifiedAt;
  if (!verifiedAt) return false;
  return Date.now() - verifiedAt.getTime() <= SENSITIVE_ACCESS_TTL_MS;
}

function setNoStoreHeaders(res: any): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
}

router.post('/verify-sensitive-session', async (req, res, next) => {
  try {
    setNoStoreHeaders(res);
    const adminPassword = String(req.body?.password || '');
    if (!adminPassword) {
      res.status(400).json({ error: 'Administrator password is required.' });
      return;
    }

    const adminUser = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!adminUser) {
      res.status(403).json({ error: 'Administrator account not found.' });
      return;
    }
    const valid = await verifyPassword(adminPassword, adminUser.passwordHash);
    if (!valid) {
      res.status(403).json({ error: 'Administrator password verification failed.' });
      return;
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: req.auth!.sessionId },
        data: { sensitiveAccessVerifiedAt: now },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_VERIFIED_SENSITIVE_SESSION',
        entityType: 'SESSION',
        entityId: req.auth!.sessionId,
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ verified: true, verifiedAt: now.toISOString() });
  } catch (err) {
    next(err);
  }
});

router.get('/employees/:id', async (req, res, next) => {
  try {
    setNoStoreHeaders(res);
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            accountStatus: true,
            emailVerifiedAt: true,
            failedLoginAttempts: true,
            lockedUntil: true,
          },
        },
        reportingManager: true,
        bankDetails: true,
        salaryRates: { orderBy: { effectiveFrom: 'desc' } },
        clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
        workLogs: { orderBy: { workDate: 'desc' }, take: 100 },
        payments: {
          include: {
            receipt: true,
            payroll: { select: { periodStart: true, periodEnd: true, totalApprovedHours: true } },
          },
          orderBy: { paymentDate: 'desc' },
        },
        profileChangeRequests: { orderBy: { createdAt: 'desc' }, take: 15 },
      },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: { entityId: { in: [emp.id, emp.userId] } },
      include: { actor: { select: { email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const uanPlain = emp.encryptedUanNumber ? decryptField(emp.encryptedUanNumber) : null;
    const pfPlain = emp.encryptedPfNumber ? decryptField(emp.encryptedPfNumber) : null;
    const esicPlain = emp.encryptedEsicNumber ? decryptField(emp.encryptedEsicNumber) : null;
    const sensitiveActive = isSensitiveSessionActive(req);
    const aadhaarPlain = sensitiveActive && emp.encryptedAadhaarNumber
      ? decryptField(emp.encryptedAadhaarNumber)
      : null;
    const panPlain = sensitiveActive && emp.encryptedPanNumber
      ? decryptField(emp.encryptedPanNumber)
      : null;
    const bankAccountPlain = sensitiveActive && emp.bankDetails?.encryptedAccountNumber
      ? decryptField(emp.bankDetails.encryptedAccountNumber)
      : null;

    if (sensitiveActive) {
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_VIEWED_EMPLOYEE_PII',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: emp.id,
        ipAddress: req.ip,
      });
    }

    const allWorkLogs = await prisma.workLog.findMany({
      where: { employeeId: emp.id },
      select: {
        hoursWorked: true,
        workDate: true,
        approvalStatus: true,
        paymentStatus: true,
        payrollItem: { select: { id: true } },
      },
    });
    const pendingPayrolls = await prisma.payrollRecord.findMany({
      where: {
        employeeId: emp.id,
        payrollStatus: { in: [PayrollStatus.CALCULATED, PayrollStatus.PAYMENT_PENDING] },
      },
      select: { netSalary: true },
    });
    const totalApprovedHours = sumDecimals(
      allWorkLogs
        .filter((l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED)
        .map((l) => l.hoursWorked)
    );
    const totalPaidSalary = sumDecimals(emp.payments.map((p) => p.amount));
    const unbilledApproved = sumDecimals(
      allWorkLogs
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED &&
            l.paymentStatus === WorkLogPaymentStatus.UNPAID &&
            !l.payrollItem
        )
        .map((l) => {
          const rate = findApplicableRateForDate(emp.salaryRates, l.workDate);
          return rate ? multiplyHoursAndRate(l.hoursWorked, rate) : new Prisma.Decimal(0);
        })
    );
    const pendingPayrollNet = sumDecimals(pendingPayrolls.map((p) => p.netSalary));
    const pendingSalaryBalance = fromPaise(toPaise(unbilledApproved) + toPaise(pendingPayrollNet));
    const totalSalaryEarned = fromPaise(toPaise(totalPaidSalary) + toPaise(pendingSalaryBalance));

    const {
      encryptedAadhaarNumber: _ea,
      encryptedPanNumber: _ep,
      encryptedUanNumber: _eu,
      encryptedPfNumber: _epf,
      encryptedEsicNumber: _eesic,
      ...empSafe
    } = emp;

    res.json({
      employee: {
        ...empSafe,
        sensitiveAccessVerified: sensitiveActive,
        dateOfJoining: emp.dateOfJoining ? formatDateISO(emp.dateOfJoining) : '',
        dateOfBirth: emp.dateOfBirth ? formatDateISO(emp.dateOfBirth) : '',
        residentialAddress: emp.residentialAddress || '',
        profilePhotoUrl: emp.profilePhotoUrl || '',
        aadhaarDocUrl: emp.aadhaarDocUrl || '',
        aadhaarDocName: emp.aadhaarDocName || '',
        panDocUrl: emp.panDocUrl || '',
        panDocName: emp.panDocName || '',
        kycVerifiedAt: emp.kycVerifiedAt ? emp.kycVerifiedAt.toISOString() : null,
        aadhaarNumber: aadhaarPlain,
        panNumber: panPlain,
        uanNumber: sensitiveActive ? uanPlain : null,
        pfNumber: sensitiveActive ? pfPlain : null,
        esicNumber: sensitiveActive ? esicPlain : null,
        aadhaarMasked: emp.aadhaarLast4 ? `XXXX-XXXX-${emp.aadhaarLast4}` : null,
        panMasked: emp.panMasked || null,
        uanMasked: uanPlain ? `XXXXXXXX${uanPlain.slice(-4)}` : null,
        pfMasked: pfPlain ? `XXXXXX${pfPlain.slice(-4)}` : null,
        esicMasked: esicPlain ? `XXXXXX${esicPlain.slice(-4)}` : null,
        salaryOverview: {
          totalApprovedHours: totalApprovedHours.toFixed(2),
          totalSalaryEarned: totalSalaryEarned.toFixed(2),
          totalPaidSalary: totalPaidSalary.toFixed(2),
          pendingSalaryBalance: pendingSalaryBalance.toFixed(2),
        },
        bankDetails: emp.bankDetails
          ? {
              accountHolderName: emp.bankDetails.accountHolderName,
              bankName: emp.bankDetails.bankName,
              accountNumber: bankAccountPlain,
              accountMasked: maskAccountNumber(emp.bankDetails.accountLast4),
              ifscCode: emp.bankDetails.ifscCode,
              branchName: emp.bankDetails.branchName || '',
              accountType: emp.bankDetails.accountType || '',
              verificationStatus: emp.bankDetails.verificationStatus,
            }
          : null,
        workLogs: emp.workLogs.map((w) => ({
          ...w,
          workDate: formatDateISO(w.workDate),
          hoursWorked: w.hoursWorked.toString(),
        })),
        salaryRates: emp.salaryRates.map((r) => ({
          ...r,
          salaryType: r.salaryType,
          hourlyRate: r.hourlyRate.toString(),
          annualSalary: r.annualSalary ? r.annualSalary.toString() : null,
          monthlySalary: r.monthlySalary ? r.monthlySalary.toString() : null,
          effectiveFrom: formatDateISO(r.effectiveFrom),
          effectiveTo: r.effectiveTo ? formatDateISO(r.effectiveTo) : null,
        })),
        clientBillingRates: emp.clientBillingRates.map((r) => ({
          ...r,
          hourlyRate: r.hourlyRate.toString(),
          effectiveFrom: formatDateISO(r.effectiveFrom),
          effectiveTo: r.effectiveTo ? formatDateISO(r.effectiveTo) : null,
        })),
        payments: emp.payments.map((p) => ({
          ...p,
          amount: p.amount.toString(),
          paymentDate: formatDateISO(p.paymentDate),
          periodStart: p.payroll ? formatDateISO(p.payroll.periodStart) : null,
          periodEnd: p.payroll ? formatDateISO(p.payroll.periodEnd) : null,
          totalApprovedHours: p.payroll ? p.payroll.totalApprovedHours.toString() : null,
        })),
        auditLogs,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/employees/:id/overview', async (req, res, next) => {
  try {
    const employeeId = String(req.params.id);
    const period = typeof req.query.period === 'string' ? req.query.period : 'month';
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;

    const range = resolveDateRange({
      period: from && to ? undefined : month ? undefined : period,
      from,
      to,
      month,
    });

    const [finance, leaveBalance, periodLogs] = await Promise.all([
      computeEmployeeFinancialDetail(employeeId, { period, month, from, to }),
      computeEmployeeLeaveBalance(employeeId, { start: range.start, end: range.end }),
      prisma.workLog.findMany({
        where: {
          employeeId,
          workDate: { gte: range.start, lte: range.end },
          approvalStatus: { not: WorkLogApprovalStatus.DRAFT },
        },
        select: { hoursWorked: true, approvalStatus: true },
      }),
    ]);

    const totalWorkingHours = sumDecimals(periodLogs.map((l) => l.hoursWorked));
    const pendingApprovalHours = sumDecimals(
      periodLogs
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
            l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL
        )
        .map((l) => l.hoursWorked)
    );

    res.json({
      period: finance.period,
      hours: {
        totalWorkingHours: Number(totalWorkingHours.toFixed(2)),
        adminApprovedHours: finance.summary.totalApprovedHours,
        pendingApprovalHours: Number(pendingApprovalHours.toFixed(2)),
      },
      rates: {
        hourlySalaryRate: finance.currentSalaryRate,
        clientBillingRate: finance.currentBillingRate,
        profitPerHour: finance.profitPerHour,
      },
      financials: finance.summary,
      leaves: {
        availablePaid: leaveBalance.paid.available,
        usedPaid: leaveBalance.paid.approvedTaken,
        allocatedPaid: leaveBalance.paid.totalAllocated,
        availableUnpaid: leaveBalance.unpaid.available,
        usedUnpaid: leaveBalance.unpaid.approvedTaken,
        pendingDays: leaveBalance.paid.pending + leaveBalance.unpaid.pending,
        totalAvailable: Number(
          (leaveBalance.paid.available + leaveBalance.unpaid.available).toFixed(2)
        ),
        totalUsed: Number(
          (leaveBalance.paid.approvedTaken + leaveBalance.unpaid.approvedTaken).toFixed(2)
        ),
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

router.post('/employees/:id/reveal-sensitive', async (req, res, next) => {
  try {
    const adminPassword = String(req.body?.password || '');
    if (!adminPassword) {
      res.status(400).json({ error: 'Administrator password verification is required to reveal sensitive PII.' });
      return;
    }

    const adminUser = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!adminUser) {
      res.status(403).json({ error: 'Administrator account not found.' });
      return;
    }
    const valid = await verifyPassword(adminPassword, adminUser.passwordHash);
    if (!valid) {
      res.status(403).json({ error: 'Administrator password verification failed.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: { bankDetails: true },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    await prisma.session.update({
      where: { id: req.auth!.sessionId },
      data: { sensitiveAccessVerifiedAt: new Date() },
    });

    await recordAuditLog({
      performedBy: req.auth!.userId,
      action: 'ADMIN_REVEALED_EMPLOYEE_PII',
      entityType: 'EMPLOYEE_PROFILE',
      entityId: emp.id,
      ipAddress: req.ip,
    });

    res.json({
      aadhaarNumber: emp.encryptedAadhaarNumber ? decryptField(emp.encryptedAadhaarNumber) : null,
      panNumber: emp.encryptedPanNumber ? decryptField(emp.encryptedPanNumber) : null,
      uanNumber: emp.encryptedUanNumber ? decryptField(emp.encryptedUanNumber) : null,
      pfNumber: emp.encryptedPfNumber ? decryptField(emp.encryptedPfNumber) : null,
      bankAccountNumber: emp.bankDetails?.encryptedAccountNumber
        ? decryptField(emp.bankDetails.encryptedAccountNumber)
        : null,
      ifscCode: emp.bankDetails?.ifscCode || null,
      accountHolderName: emp.bankDetails?.accountHolderName || null,
      bankName: emp.bankDetails?.bankName || null,
      branchName: emp.bankDetails?.branchName || null,
      accountType: emp.bankDetails?.accountType || null,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/employees/:id/reveal-field', async (req, res, next) => {
  try {
    setNoStoreHeaders(res);
    const field = String(req.body?.field || '').trim();
    if (!['aadhaar', 'pan', 'uan', 'pf', 'esic', 'bankAccount'].includes(field)) {
      res.status(400).json({ error: 'Invalid sensitive field requested.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: String(req.params.id) },
      include: { bankDetails: true },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    let value: string | null = null;
    if (field === 'aadhaar') {
      value = emp.encryptedAadhaarNumber ? decryptField(emp.encryptedAadhaarNumber) : null;
    } else if (field === 'pan') {
      value = emp.encryptedPanNumber ? decryptField(emp.encryptedPanNumber) : null;
    } else if (field === 'uan') {
      value = emp.uanNotApplicable
        ? 'Not Applicable'
        : emp.encryptedUanNumber
          ? decryptField(emp.encryptedUanNumber)
          : null;
    } else if (field === 'pf') {
      value = emp.pfNotApplicable
        ? 'Not Applicable'
        : emp.encryptedPfNumber
          ? decryptField(emp.encryptedPfNumber)
          : null;
    } else if (field === 'esic') {
      value = emp.esicNotApplicable
        ? 'Not Applicable'
        : emp.encryptedEsicNumber
          ? decryptField(emp.encryptedEsicNumber)
          : null;
    } else if (field === 'bankAccount') {
      value = emp.bankDetails?.encryptedAccountNumber
        ? decryptField(emp.bankDetails.encryptedAccountNumber)
        : null;
    }

    await recordAuditLog({
      performedBy: req.auth!.userId,
      action: 'ADMIN_REVEALED_SENSITIVE_FIELD',
      entityType: 'EMPLOYEE_PROFILE',
      entityId: emp.id,
      newValue: { field },
      ipAddress: req.ip,
    });

    res.json({ field, value });
  } catch (err) {
    next(err);
  }
});

router.get('/employees/:id/photo', async (req, res, next) => {
  try {
    setNoStoreHeaders(res);
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: String(req.params.id) },
      select: { id: true, employeeCode: true, fullName: true, profilePhotoUrl: true },
    });
    if (!emp || !emp.profilePhotoUrl) {
      res.status(404).json({ error: 'Employee profile photograph not found.' });
      return;
    }

    const isDownload = req.query.download === 'true';
    await recordAuditLog({
      performedBy: req.auth!.userId,
      action: isDownload ? 'ADMIN_DOWNLOADED_EMPLOYEE_PHOTO' : 'ADMIN_VIEWED_EMPLOYEE_PHOTO',
      entityType: 'EMPLOYEE_PROFILE',
      entityId: emp.id,
      ipAddress: req.ip,
    });

    const dataMatch = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(emp.profilePhotoUrl);
    if (dataMatch) {
      const mime = dataMatch[1].toLowerCase();
      const ext = mime === 'image/jpeg' || mime === 'image/jpg' ? 'jpg' : mime.split('/')[1];
      const buffer = Buffer.from(dataMatch[2], 'base64');
      const safeName =
        emp.fullName
          .trim()
          .replace(/[^a-zA-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'Employee';
      const filename = `${safeName}_${emp.employeeCode}_Profile.${ext}`;

      res.setHeader('Content-Type', mime);
      if (isDownload) {
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      }
      res.send(buffer);
      return;
    }

    if (/^https?:\/\//i.test(emp.profilePhotoUrl)) {
      res.redirect(emp.profilePhotoUrl);
      return;
    }

    res.status(404).json({ error: 'Unsupported profile photograph format.' });
  } catch (err) {
    next(err);
  }
});

router.put('/employees/:id', async (req, res, next) => {
  try {
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const {
      fullName,
      phoneNumber,
      dateOfBirth,
      residentialAddress,
      profilePhotoUrl,
      gender,
      designation,
      department,
      employmentType,
      dateOfJoining,
      accountStatus,
      verifyProfile,
      verifyKyc,
      verifyBank,
      aadhaarNumber,
      panNumber,
      uanNumber,
      pfNumber,
      esicNumber,
      uanNotApplicable,
      pfNotApplicable,
      esicNotApplicable,
      reportingManagerId,
      approvePendingChangeRequestId,
      bankVerificationStatus,
      accountHolderName,
      bankName,
      bankAccountNumber,
      ifscCode,
      branchName,
      accountType,
    } = req.body;

    await prisma.$transaction(async (tx) => {
      if (accountStatus && Object.values(AccountStatus).includes(accountStatus)) {
        await tx.user.update({
          where: { id: emp.userId },
          data: { accountStatus },
        });
        if (
          accountStatus === AccountStatus.REJECTED ||
          accountStatus === AccountStatus.INACTIVE ||
          accountStatus === AccountStatus.SUSPENDED
        ) {
          await tx.session.updateMany({
            where: { userId: emp.userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        if (
          accountStatus === AccountStatus.ACTIVE &&
          emp.user.accountStatus !== AccountStatus.ACTIVE
        ) {
          await createNotification({
            userId: emp.userId,
            notificationType: 'ACCOUNT_ACTIVATED',
            title: 'Employment Account Approved & Activated',
            message: 'Your LCAPTECH account has been approved and activated by Admin.',
            linkPath: '/employee/dashboard',
            emailTo: emp.user.email,
            tx,
          });
        } else if (accountStatus === AccountStatus.REJECTED) {
          await sendMail({
            to: emp.user.email,
            subject: 'LCAPTECH Employee Application Update',
            text: `Hello ${emp.fullName}, your LCAPTECH employee registration was not approved by Admin.${req.body?.rejectionReason ? ` Remarks: ${req.body.rejectionReason}` : ''}`,
          });
        }
      }

      const cleanAadhaar =
        typeof aadhaarNumber === 'string' && /^\d{12}$/.test(aadhaarNumber.trim())
          ? aadhaarNumber.trim()
          : null;
      const cleanPan =
        typeof panNumber === 'string' && /^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(panNumber.trim())
          ? panNumber.trim().toUpperCase()
          : null;
      const cleanUan =
        typeof uanNumber === 'string' && uanNumber.trim() && !uanNumber.includes('X')
          ? uanNumber.trim()
          : null;
      const cleanPf =
        typeof pfNumber === 'string' && pfNumber.trim() && !pfNumber.includes('X')
          ? pfNumber.trim()
          : null;
      const cleanEsic =
        typeof esicNumber === 'string' && esicNumber.trim() && !esicNumber.includes('X')
          ? esicNumber.trim()
          : null;

      await tx.employeeProfile.update({
        where: { id: emp.id },
        data: {
          ...(fullName ? { fullName: String(fullName).trim() } : {}),
          ...(phoneNumber !== undefined ? { phoneNumber: String(phoneNumber).trim() } : {}),
          ...(dateOfBirth !== undefined
            ? { dateOfBirth: dateOfBirth ? parseDateISO(String(dateOfBirth)) : null }
            : {}),
          ...(residentialAddress !== undefined
            ? { residentialAddress: String(residentialAddress).trim() || null }
            : {}),
          ...(profilePhotoUrl !== undefined
            ? { profilePhotoUrl: String(profilePhotoUrl).trim() || null }
            : {}),
          ...(gender !== undefined ? { gender: String(gender).trim() || null } : {}),
          ...(designation !== undefined ? { designation: String(designation).trim() } : {}),
          ...(department !== undefined ? { department: String(department).trim() } : {}),
          ...(employmentType !== undefined ? { employmentType: String(employmentType).trim() || null } : {}),
          ...(dateOfJoining ? { dateOfJoining: parseDateISO(dateOfJoining) } : {}),
          ...(cleanAadhaar
            ? {
                encryptedAadhaarNumber: encryptField(cleanAadhaar),
                aadhaarLast4: cleanAadhaar.slice(-4),
              }
            : {}),
          ...(cleanPan
            ? {
                encryptedPanNumber: encryptField(cleanPan),
                panMasked: maskPan(cleanPan),
              }
            : {}),
          ...(cleanUan ? { encryptedUanNumber: encryptField(cleanUan) } : {}),
          ...(cleanPf ? { encryptedPfNumber: encryptField(cleanPf) } : {}),
          ...(cleanEsic ? { encryptedEsicNumber: encryptField(cleanEsic) } : {}),
          ...(uanNotApplicable !== undefined ? { uanNotApplicable: Boolean(uanNotApplicable) } : {}),
          ...(pfNotApplicable !== undefined ? { pfNotApplicable: Boolean(pfNotApplicable) } : {}),
          ...(esicNotApplicable !== undefined ? { esicNotApplicable: Boolean(esicNotApplicable) } : {}),
          ...(verifyProfile || verifyKyc
            ? {
                profileCompletionStatus: ProfileCompletionStatus.VERIFIED,
                kycVerifiedAt: new Date(),
              }
            : {}),
        },
      });

      const cleanBankAcc =
        typeof bankAccountNumber === 'string' && /^\d{6,20}$/.test(bankAccountNumber.trim())
          ? bankAccountNumber.trim()
          : null;
      const hasBankFieldUpdate =
        accountHolderName !== undefined ||
        bankName !== undefined ||
        ifscCode !== undefined ||
        branchName !== undefined ||
        accountType !== undefined ||
        cleanBankAcc !== null ||
        Boolean(verifyProfile) ||
        Boolean(verifyBank) ||
        Boolean(bankVerificationStatus);

      if (hasBankFieldUpdate) {
        const existingBank = await tx.employeeBankDetail.findUnique({
          where: { employeeId: emp.id },
        });
        const nextBankStatus =
          bankVerificationStatus && Object.values(VerificationStatus).includes(bankVerificationStatus)
            ? bankVerificationStatus
            : verifyProfile || verifyBank
              ? VerificationStatus.VERIFIED
              : existingBank?.verificationStatus || VerificationStatus.PENDING;

        if (existingBank) {
          await tx.employeeBankDetail.update({
            where: { employeeId: emp.id },
            data: {
              ...(accountHolderName !== undefined
                ? { accountHolderName: String(accountHolderName).trim() }
                : {}),
              ...(bankName !== undefined ? { bankName: String(bankName).trim() } : {}),
              ...(ifscCode !== undefined ? { ifscCode: String(ifscCode).trim().toUpperCase() } : {}),
              ...(branchName !== undefined
                ? { branchName: String(branchName).trim() || null }
                : {}),
              ...(accountType !== undefined
                ? { accountType: String(accountType).trim() || null }
                : {}),
              ...(cleanBankAcc
                ? {
                    encryptedAccountNumber: encryptField(cleanBankAcc)!,
                    accountLast4: cleanBankAcc.slice(-4),
                  }
                : {}),
              verificationStatus: nextBankStatus,
            },
          });
        } else if (accountHolderName && bankName && cleanBankAcc && ifscCode) {
          await tx.employeeBankDetail.create({
            data: {
              employeeId: emp.id,
              accountHolderName: String(accountHolderName).trim(),
              bankName: String(bankName).trim(),
              encryptedAccountNumber: encryptField(cleanBankAcc)!,
              accountLast4: cleanBankAcc.slice(-4),
              ifscCode: String(ifscCode).trim().toUpperCase(),
              branchName: branchName ? String(branchName).trim() : null,
              accountType: accountType ? String(accountType).trim() : null,
              verificationStatus: nextBankStatus,
            },
          });
        }
      }

      if (reportingManagerId !== undefined && reportingManagerId !== emp.reportingManagerId) {
        await tx.managerAssignment.updateMany({
          where: { employeeId: emp.id, effectiveTo: null },
          data: { effectiveTo: new Date() },
        });
        if (reportingManagerId) {
          await tx.managerAssignment.create({
            data: {
              employeeId: emp.id,
              managerId: reportingManagerId,
              assignedBy: req.auth!.userId,
            },
          });
        }
        await tx.employeeProfile.update({
          where: { id: emp.id },
          data: { reportingManagerId: reportingManagerId || null, pendingReportingManagerId: null },
        });
        await createNotification({
          userId: emp.userId,
          notificationType: 'REPORTING_MANAGER_ASSIGNED',
          title: 'Reporting Manager Updated',
          message: 'Your reporting manager assignment has been confirmed by Admin.',
          linkPath: '/employee/dashboard?tab=profile',
          tx,
        });
      }

      if (approvePendingChangeRequestId) {
        const changeReq = await tx.profileChangeRequest.findUnique({
          where: { id: approvePendingChangeRequestId },
        });
        if (changeReq && changeReq.employeeId === emp.id && changeReq.approvalStatus === 'PENDING') {
          const changes = changeReq.requestedChanges as Record<string, any>;
          await tx.employeeProfile.update({
            where: { id: emp.id },
            data: {
              ...(changes.fullName ? { fullName: changes.fullName } : {}),
              ...(changes.gender ? { gender: changes.gender } : {}),
              ...(changes.phoneNumber ? { phoneNumber: changes.phoneNumber } : {}),
              ...(changes.encryptedAadhaarNumber
                ? { encryptedAadhaarNumber: changes.encryptedAadhaarNumber, aadhaarLast4: changes.aadhaarLast4 }
                : {}),
              ...(changes.encryptedPanNumber
                ? { encryptedPanNumber: changes.encryptedPanNumber, panMasked: changes.panMasked }
                : {}),
              ...(changes.reportingManagerId
                ? { reportingManagerId: changes.reportingManagerId, pendingReportingManagerId: null }
                : {}),
              profileCompletionStatus: ProfileCompletionStatus.VERIFIED,
            },
          });
          if (changes.accountHolderName || changes.encryptedAccountNumber) {
            await tx.employeeBankDetail.updateMany({
              where: { employeeId: emp.id },
              data: {
                ...(changes.accountHolderName ? { accountHolderName: changes.accountHolderName } : {}),
                ...(changes.bankName ? { bankName: changes.bankName } : {}),
                ...(changes.ifscCode ? { ifscCode: changes.ifscCode } : {}),
                ...(changes.encryptedAccountNumber
                  ? { encryptedAccountNumber: changes.encryptedAccountNumber, accountLast4: changes.accountLast4 }
                  : {}),
                verificationStatus: VerificationStatus.VERIFIED,
              },
            });
          }
          await tx.profileChangeRequest.update({
            where: { id: changeReq.id },
            data: {
              approvalStatus: ChangeApprovalStatus.APPROVED,
              reviewedBy: req.auth!.userId,
              reviewedAt: new Date(),
            },
          });
        }
      }

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_UPDATED_EMPLOYEE',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: emp.id,
        newValue: { accountStatus, designation, department, reportingManagerId, verifyProfile },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'profile.updated',
      employeeId: emp.id,
      managerId: emp.reportingManagerId,
      targetUserId: emp.userId,
    });

    res.json({ message: 'Employee record updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/employees/:id', async (req, res, next) => {
  try {
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: {
        _count: {
          select: {
            workLogs: true,
            payrollRecords: true,
            payments: true,
            salarySlips: true,
            leaveRequests: true,
            managerAssignments: true,
          },
        },
      },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const expectedPhrase = `DELETE ${emp.employeeCode}`;
    const providedPhrase = String(
      req.body?.confirmationPhrase ?? req.query?.confirmationPhrase ?? ''
    ).trim();
    if (providedPhrase !== expectedPhrase) {
      res.status(400).json({
        error: `Confirmation phrase mismatch. Please enter "${expectedPhrase}" exactly to confirm removal.`,
      });
      return;
    }

    const hasHistoricalRecords =
      emp._count.workLogs > 0 ||
      emp._count.payrollRecords > 0 ||
      emp._count.payments > 0 ||
      emp._count.salarySlips > 0 ||
      emp._count.leaveRequests > 0 ||
      emp._count.managerAssignments > 0;

    if (hasHistoricalRecords) {
      // Soft archive cleanly instead of deleting payroll/audit trail
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: emp.userId },
          data: { accountStatus: AccountStatus.ARCHIVED, deletedAt: new Date() },
        });
        await tx.session.updateMany({
          where: { userId: emp.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await recordAuditLog({
          performedBy: req.auth!.userId,
          action: 'EMPLOYEE_ARCHIVED',
          entityType: 'EMPLOYEE_PROFILE',
          entityId: emp.id,
          newValue: { employeeCode: emp.employeeCode, mode: 'archived' },
          ipAddress: req.ip,
          tx,
        });
      });

      publishPortalEvent({
        type: 'account.updated',
        employeeId: emp.id,
        targetUserId: emp.userId,
      });

      res.json({
        mode: 'archived',
        message: `${emp.fullName} (${emp.employeeCode}) archived safely while preserving work logs, salary records, and audit history.`,
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.leaveBalanceTransaction.deleteMany({ where: { employeeId: emp.id } });
      await tx.monthlyLeaveAllocation.deleteMany({ where: { employeeId: emp.id } });
      await tx.employeeLeaveConfig.deleteMany({ where: { employeeId: emp.id } });
      await tx.salaryRate.deleteMany({ where: { employeeId: emp.id } });
      await tx.salaryStructure.deleteMany({ where: { employeeId: emp.id } });
      await tx.employeeBankDetail.deleteMany({ where: { employeeId: emp.id } });
      await tx.profileChangeRequest.deleteMany({ where: { employeeId: emp.id } });
      await tx.notification.deleteMany({ where: { userId: emp.userId } });
      await tx.session.deleteMany({ where: { userId: emp.userId } });
      await tx.emailVerificationToken.deleteMany({ where: { userId: emp.userId } });
      await tx.passwordResetToken.deleteMany({ where: { userId: emp.userId } });
      await tx.passwordResetChallenge.deleteMany({ where: { userId: emp.userId } });
      await tx.employeeProfile.delete({ where: { id: emp.id } });
      await tx.user.delete({ where: { id: emp.userId } });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'EMPLOYEE_PERMANENTLY_DELETED',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: emp.id,
        newValue: { employeeCode: emp.employeeCode, fullName: emp.fullName },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'account.updated',
      employeeId: emp.id,
      targetUserId: emp.userId,
    });

    res.json({
      mode: 'deleted',
      message: `${emp.fullName} (${emp.employeeCode}) removed successfully.`,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/employees/:id/reset-password', async (req, res, next) => {
  try {
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const tempPassword = String(req.body?.newPassword || '').trim() || generateTemporaryPassword();
    if (tempPassword.length < 8) {
      res.status(400).json({ error: 'Temporary password must be at least 8 characters.' });
      return;
    }
    const passwordHash = await hashPassword(tempPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: emp.userId },
        data: { passwordHash, mustChangePassword: true, failedLoginAttempts: 0, lockedUntil: null },
      });
      await tx.session.updateMany({
        where: { userId: emp.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_RESET_EMPLOYEE_PASSWORD',
        entityType: 'USER',
        entityId: emp.userId,
        ipAddress: req.ip,
        tx,
      });
    });

    await sendMail({
      to: emp.user.email,
      subject: 'LCAPTECH Temporary Password Issued',
      text: `Hello ${emp.fullName}, an administrator reset your password. Sign in at ${env.appUrl}/employee/login and set a new password immediately.`,
    });

    res.json({
      message: 'Temporary password set and active sessions revoked.',
      temporaryPassword: tempPassword,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/employees/:id/unlock', async (req, res, next) => {
  try {
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, email: true } } },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: emp.userId },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'EMPLOYEE_ACCOUNT_UNLOCKED',
        entityType: 'USER',
        entityId: emp.userId,
        newValue: { email: emp.user.email },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: `Account unlocked for ${emp.fullName}.` });
  } catch (err) {
    next(err);
  }
});

router.post('/employees/:id/activate', async (req, res, next) => {
  try {
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, email: true, accountStatus: true } } },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: emp.userId },
        data: { accountStatus: AccountStatus.ACTIVE, deletedAt: null },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_ACTIVATED_EMPLOYEE',
        entityType: 'USER',
        entityId: emp.userId,
        previousValue: { accountStatus: emp.user.accountStatus },
        newValue: { accountStatus: AccountStatus.ACTIVE },
        ipAddress: req.ip,
        tx,
      });

      await createNotification({
        userId: emp.userId,
        notificationType: 'ACCOUNT_ACTIVATED',
        title: 'Account Activated',
        message: 'Your LCAPTECH employee account has been activated by an Administrator.',
        linkPath: '/employee/dashboard',
        emailTo: emp.user.email,
        tx,
      });
    });

    publishPortalEvent({
      type: 'account.updated',
      employeeId: emp.id,
      targetUserId: emp.userId,
    });

    res.json({ message: `Account activated for ${emp.fullName}.` });
  } catch (err) {
    next(err);
  }
});

router.post('/employees/:id/deactivate', async (req, res, next) => {
  try {
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, email: true, accountStatus: true } } },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: emp.userId },
        data: { accountStatus: AccountStatus.INACTIVE },
      });

      await tx.session.updateMany({
        where: { userId: emp.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_DEACTIVATED_EMPLOYEE',
        entityType: 'USER',
        entityId: emp.userId,
        previousValue: { accountStatus: emp.user.accountStatus },
        newValue: { accountStatus: AccountStatus.INACTIVE },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'account.updated',
      employeeId: emp.id,
      targetUserId: emp.userId,
    });

    res.json({ message: `Account deactivated for ${emp.fullName}.` });
  } catch (err) {
    next(err);
  }
});

const verifyStatusSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
  remarks: z.string().trim().max(500).optional(),
});

router.post('/kyc/:employeeId/verify', async (req, res, next) => {
  try {
    const parsed = verifyStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Verification status must be VERIFIED or REJECTED.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: String(req.params.employeeId) },
      include: { user: { select: { id: true, email: true } } },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const nextStatus =
      parsed.data.status === 'VERIFIED'
        ? ProfileCompletionStatus.VERIFIED
        : ProfileCompletionStatus.PENDING_VERIFICATION;

    await prisma.$transaction(async (tx) => {
      await tx.employeeProfile.update({
        where: { id: emp.id },
        data: {
          profileCompletionStatus: nextStatus,
          kycVerifiedAt: parsed.data.status === 'VERIFIED' ? new Date() : null,
        },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_KYC_VERIFICATION',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: emp.id,
        newValue: { status: nextStatus, remarks: parsed.data.remarks || null },
        ipAddress: req.ip,
        tx,
      });

      await createNotification({
        userId: emp.userId,
        notificationType: 'KYC_VERIFICATION_UPDATE',
        title: parsed.data.status === 'VERIFIED' ? 'KYC Verified' : 'KYC Verification Rejected',
        message:
          parsed.data.status === 'VERIFIED'
            ? 'Your KYC documents have been verified by the Administrator.'
            : `Your KYC verification was rejected.${parsed.data.remarks ? ` Remarks: ${parsed.data.remarks}` : ''}`,
        linkPath: '/employee/dashboard?tab=profile',
        emailTo: emp.user.email,
        tx,
      });
    });

    res.json({ message: `KYC marked as ${parsed.data.status}.`, status: nextStatus });
  } catch (err) {
    next(err);
  }
});

router.post('/bank/:employeeId/verify', async (req, res, next) => {
  try {
    const parsed = verifyStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Verification status must be VERIFIED or REJECTED.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: String(req.params.employeeId) },
      include: {
        user: { select: { id: true, email: true } },
        bankDetails: true,
      },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    if (!emp.bankDetails) {
      res.status(404).json({ error: 'Employee has not submitted bank details yet.' });
      return;
    }

    const nextStatus =
      parsed.data.status === 'VERIFIED' ? VerificationStatus.VERIFIED : VerificationStatus.REJECTED;

    await prisma.$transaction(async (tx) => {
      await tx.employeeBankDetail.update({
        where: { employeeId: emp.id },
        data: { verificationStatus: nextStatus },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_BANK_VERIFICATION',
        entityType: 'EMPLOYEE_BANK_DETAIL',
        entityId: emp.bankDetails!.id,
        newValue: { status: nextStatus, remarks: parsed.data.remarks || null },
        ipAddress: req.ip,
        tx,
      });

      await createNotification({
        userId: emp.userId,
        notificationType: 'BANK_VERIFICATION_UPDATE',
        title: parsed.data.status === 'VERIFIED' ? 'Bank Details Verified' : 'Bank Details Rejected',
        message:
          parsed.data.status === 'VERIFIED'
            ? 'Your bank account details have been verified by the Administrator.'
            : `Your bank details verification was rejected.${parsed.data.remarks ? ` Remarks: ${parsed.data.remarks}` : ''}`,
        linkPath: '/employee/dashboard?tab=profile',
        emailTo: emp.user.email,
        tx,
      });
    });

    res.json({ message: `Bank details marked as ${parsed.data.status}.`, status: nextStatus });
  } catch (err) {
    next(err);
  }
});

/**
 * MANAGERS CRUD & LIFECYCLE
 */
router.get('/managers', async (_req, res, next) => {
  try {
    const [managers, pendingCounts] = await Promise.all([
      prisma.managerProfile.findMany({
        where: { user: { deletedAt: null } },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              accountStatus: true,
              failedLoginAttempts: true,
              lockedUntil: true,
            },
          },
          assignedEmployees: {
            where: { user: { deletedAt: null } },
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              user: { select: { accountStatus: true } },
            },
          },
          _count: { select: { workLogs: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.workLog.groupBy({
        by: ['reportingManagerId'],
        where: {
          reportingManagerId: { not: null },
          approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
        },
        _count: { _all: true },
      }),
    ]);

    const pendingMap = new Map<string, number>();
    for (const row of pendingCounts) {
      if (row.reportingManagerId) {
        pendingMap.set(row.reportingManagerId, row._count._all);
      }
    }

    res.json({
      managers: managers.map((m) => ({
        id: m.id,
        userId: m.userId,
        managerCode: m.managerCode,
        fullName: m.fullName,
        email: m.user.email,
        accountStatus: m.user.accountStatus,
        failedLoginAttempts: m.user.failedLoginAttempts,
        lockedUntil: m.user.lockedUntil,
        isLocked: Boolean(m.user.lockedUntil && m.user.lockedUntil > new Date()),
        phoneNumber: m.phoneNumber,
        department: m.department,
        designation: m.designation,
        dateOfJoining: formatDateISO(m.dateOfJoining),
        assignedEmployees: m.assignedEmployees.map((e) => ({
          id: e.id,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          accountStatus: e.user.accountStatus,
        })),
        pendingApprovalCount: pendingMap.get(m.id) || 0,
        workLogReviewCount: m._count.workLogs,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/managers', async (req, res, next) => {
  try {
    const parsed = managerCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed.' });
      return;
    }

    const data = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      res.status(409).json({ error: 'A user with this email already exists.' });
      return;
    }

    // In local development/test, initial password equals the registered email address.
    // In production, Admin must configure a secure password distinct from the email before enabling.
    let initialPassword = data.email;
    if (env.isProduction) {
      const provided = data.initialPassword?.trim() || '';
      if (provided.length < 8 || provided.toLowerCase() === data.email) {
        res.status(400).json({
          error:
            'In production, you must configure a secure initial password (at least 8 characters and different from email) before enabling the manager account.',
        });
        return;
      }
      initialPassword = provided;
    }
    const passwordHash = await hashPassword(initialPassword);
    const rawInviteToken = generateRandomToken(32);

    const created = await prisma.$transaction(async (tx) => {
      const count = await tx.managerProfile.count();
      const managerCode = `LCAP-MGR-${String(count + 1).padStart(4, '0')}`;

      const user = await tx.user.create({
        data: {
          email: data.email,
          passwordHash,
          role: Role.MANAGER,
          accountStatus: data.accountStatus as AccountStatus,
          emailVerifiedAt: new Date(),
          mustChangePassword: false,
        },
      });

      const mgr = await tx.managerProfile.create({
        data: {
          userId: user.id,
          managerCode,
          fullName: data.fullName,
          phoneNumber: data.phoneNumber,
          department: data.department,
          designation: data.designation,
          dateOfJoining: parseDateISO(data.dateOfJoining),
        },
      });

      await tx.managerInviteToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawInviteToken),
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_CREATED_MANAGER',
        entityType: 'MANAGER_PROFILE',
        entityId: mgr.id,
        newValue: { email: data.email, managerCode, department: data.department },
        ipAddress: req.ip,
        tx,
      });

      return mgr;
    });

    const inviteUrl = `${env.appUrl}/manager/activate?token=${rawInviteToken}`;
    const mailRes = await sendMail({
      to: data.email,
      subject: 'Activate Your LCAPTECH Manager Account',
      text: `Hello ${data.fullName},\n\nAn LCAPTECH Admin created your Manager account (${created.managerCode}).\nActivate and set your password cleanly using this one-time link:\n${inviteUrl}\n\nNote: For security, temporary credentials expire in 72 hours.`,
    });

    res.status(201).json({
      manager: {
        ...created,
        email: data.email,
        accountStatus: data.accountStatus,
        dateOfJoining: formatDateISO(created.dateOfJoining),
      },
      initialPassword,
      temporaryPassword: initialPassword,
      isEmailPassword: !env.isProduction,
      ...(env.isProduction || mailRes.delivered ? {} : { devActivationLink: inviteUrl }),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/managers/:id', async (req, res, next) => {
  try {
    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            accountStatus: true,
            mustChangePassword: true,
            failedLoginAttempts: true,
            lockedUntil: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        assignedEmployees: {
          where: { user: { deletedAt: null } },
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: true,
            dateOfJoining: true,
            user: { select: { email: true, accountStatus: true } },
          },
          orderBy: { fullName: 'asc' },
        },
        workLogs: {
          where: { approvalStatus: { not: WorkLogApprovalStatus.DRAFT } },
          include: {
            employee: { select: { id: true, employeeCode: true, fullName: true } },
          },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        },
      },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    const [pendingApprovalCount, approvedCount, rejectedCount, auditLogs] = await Promise.all([
      prisma.workLog.count({
        where: {
          reportingManagerId: mgr.id,
          approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
        },
      }),
      prisma.workLog.count({
        where: {
          reportingManagerId: mgr.id,
          approvalStatus: {
            in: [
              WorkLogApprovalStatus.MANAGER_APPROVED,
              WorkLogApprovalStatus.ADMIN_APPROVED,
              WorkLogApprovalStatus.ADMIN_REJECTED,
            ],
          },
        },
      }),
      prisma.workLog.count({
        where: {
          reportingManagerId: mgr.id,
          approvalStatus: WorkLogApprovalStatus.MANAGER_REJECTED,
        },
      }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { entityType: 'MANAGER_PROFILE', entityId: mgr.id },
            { entityType: 'USER', entityId: mgr.userId },
            { performedBy: mgr.userId },
          ],
        },
        include: {
          actor: { select: { email: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    res.json({
      manager: {
        id: mgr.id,
        userId: mgr.userId,
        managerCode: mgr.managerCode,
        fullName: mgr.fullName,
        email: mgr.user.email,
        accountStatus: mgr.user.accountStatus,
        mustChangePassword: mgr.user.mustChangePassword,
        failedLoginAttempts: mgr.user.failedLoginAttempts,
        lockedUntil: mgr.user.lockedUntil,
        isLocked: Boolean(mgr.user.lockedUntil && mgr.user.lockedUntil > new Date()),
        phoneNumber: mgr.phoneNumber,
        department: mgr.department,
        designation: mgr.designation,
        dateOfJoining: formatDateISO(mgr.dateOfJoining),
        createdAt: mgr.user.createdAt,
        updatedAt: mgr.user.updatedAt,
        stats: {
          totalAssigned: mgr.assignedEmployees.length,
          activeAssigned: mgr.assignedEmployees.filter(
            (e) => e.user.accountStatus === AccountStatus.ACTIVE
          ).length,
          pendingApprovalCount,
          approvedCount,
          rejectedCount,
        },
        assignedEmployees: mgr.assignedEmployees.map((e) => ({
          id: e.id,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          designation: e.designation,
          department: e.department,
          dateOfJoining: e.dateOfJoining ? formatDateISO(e.dateOfJoining) : null,
          email: e.user.email,
          accountStatus: e.user.accountStatus,
        })),
        approvalHistory: mgr.workLogs.map((w) => ({
          id: w.id,
          workDate: formatDateISO(w.workDate),
          hoursWorked: Number(w.hoursWorked).toFixed(2),
          employeeId: w.employee.id,
          employeeCode: w.employee.employeeCode,
          employeeName: w.employee.fullName,
          projectName: w.projectName || '',
          workDescription: w.workDescription || '',
          approvalStatus: w.approvalStatus,
          managerRemarks: w.managerRemarks || w.rejectionReason || '',
          submittedAt: w.submittedAt,
          managerApprovedAt: w.managerApprovedAt,
          updatedAt: w.updatedAt,
        })),
        auditLogs: auditLogs.map((log) => ({
          id: log.id,
          action: log.action,
          entityType: log.entityType,
          actorEmail: log.actor?.email || 'System',
          actorRole: log.actor?.role || 'SYSTEM',
          ipAddress: log.ipAddress,
          createdAt: log.createdAt,
          newValue: log.redactedNewValue,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Shared atomic helper to resolve a manager's assigned employees and pending approvals
 * before deactivation or archival.
 */
async function resolveManagerDependenciesInTx(
  tx: Prisma.TransactionClient,
  opts: {
    sourceManagerId: string;
    sourceManagerName: string;
    resolutionMode: 'TRANSFER' | 'UNASSIGN_TO_ADMIN';
    targetManager?: { id: string; fullName: string } | null;
    adminUserId: string;
    ipAddress?: string;
    reasonLabel: string;
  }
) {
  const assigned = await tx.employeeProfile.findMany({
    where: { reportingManagerId: opts.sourceManagerId, user: { deletedAt: null } },
    select: { id: true, userId: true, fullName: true, employeeCode: true },
  });

  await tx.managerAssignment.updateMany({
    where: { managerId: opts.sourceManagerId, effectiveTo: null },
    data: { effectiveTo: new Date() },
  });

  if (opts.resolutionMode === 'TRANSFER' && opts.targetManager) {
    for (const emp of assigned) {
      await tx.managerAssignment.create({
        data: {
          employeeId: emp.id,
          managerId: opts.targetManager.id,
          assignedBy: opts.adminUserId,
        },
      });
      await createNotification({
        userId: emp.userId,
        notificationType: 'REPORTING_MANAGER_ASSIGNED',
        title: 'Reporting Manager Transferred',
        message: `You have been transferred from ${opts.sourceManagerName} to ${opts.targetManager.fullName}.`,
        linkPath: '/employee/dashboard?tab=profile',
        tx,
      });
    }

    await tx.employeeProfile.updateMany({
      where: { reportingManagerId: opts.sourceManagerId },
      data: { reportingManagerId: opts.targetManager.id, pendingReportingManagerId: null },
    });

    await tx.workLog.updateMany({
      where: {
        reportingManagerId: opts.sourceManagerId,
        approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
      },
      data: { reportingManagerId: opts.targetManager.id },
    });

    await recordAuditLog({
      performedBy: opts.adminUserId,
      action: 'MANAGER_TEAM_TRANSFERRED',
      entityType: 'MANAGER_PROFILE',
      entityId: opts.sourceManagerId,
      newValue: {
        targetManagerId: opts.targetManager.id,
        employeeCount: assigned.length,
        reason: opts.reasonLabel,
      },
      ipAddress: opts.ipAddress,
      tx,
    });
  } else {
    for (const emp of assigned) {
      await createNotification({
        userId: emp.userId,
        notificationType: 'REPORTING_MANAGER_ASSIGNED',
        title: 'Reporting Manager Temporarily Unassigned',
        message: `Your reporting manager (${opts.sourceManagerName}) is no longer active. Pending work log approvals have been routed to Admin.`,
        linkPath: '/employee/dashboard?tab=profile',
        tx,
      });
    }

    await tx.employeeProfile.updateMany({
      where: { reportingManagerId: opts.sourceManagerId },
      data: { reportingManagerId: null, pendingReportingManagerId: null },
    });

    await tx.workLog.updateMany({
      where: {
        reportingManagerId: opts.sourceManagerId,
        approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
      },
      data: {
        reportingManagerId: null,
        approvalStatus: WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL,
        managerRemarks: `Routed to Admin (${opts.reasonLabel})`,
      },
    });

    await recordAuditLog({
      performedBy: opts.adminUserId,
      action: 'MANAGER_TEAM_UNASSIGNED_TO_ADMIN',
      entityType: 'MANAGER_PROFILE',
      entityId: opts.sourceManagerId,
      newValue: {
        employeeCount: assigned.length,
        reason: opts.reasonLabel,
      },
      ipAddress: opts.ipAddress,
      tx,
    });
  }
}

router.put('/managers/:id', async (req, res, next) => {
  try {
    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: {
        user: true,
        assignedEmployees: {
          where: { user: { deletedAt: null } },
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            user: { select: { accountStatus: true } },
          },
        },
      },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    const {
      fullName,
      email,
      phoneNumber,
      department,
      designation,
      dateOfJoining,
      accountStatus,
      resolutionMode,
      targetManagerId,
    } = req.body;
    const normalizedEmail =
      email !== undefined ? String(email).trim().toLowerCase() : undefined;
    let parsedJoiningDate: Date | undefined;
    if (dateOfJoining !== undefined && String(dateOfJoining).trim()) {
      const candidate = new Date(String(dateOfJoining).trim());
      if (Number.isNaN(candidate.getTime())) {
        res.status(400).json({ error: 'Please provide a valid date of joining.' });
        return;
      }
      parsedJoiningDate = candidate;
    }

    if (normalizedEmail && normalizedEmail !== mgr.user.email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({ error: 'Please provide a valid manager email address.' });
        return;
      }
      const conflict = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (conflict && conflict.id !== mgr.userId) {
        res.status(409).json({ error: 'Another user with this email already exists.' });
        return;
      }
    }

    const deactivating =
      accountStatus &&
      accountStatus !== AccountStatus.ACTIVE &&
      accountStatus !== mgr.user.accountStatus;

    let targetMgrRecord: { id: string; fullName: string } | null = null;
    if (deactivating) {
      const pendingApprovals = await prisma.workLog.count({
        where: {
          reportingManagerId: mgr.id,
          approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
        },
      });
      if ((mgr.assignedEmployees.length > 0 || pendingApprovals > 0) && !resolutionMode) {
        res.status(409).json({
          error: `Manager has ${mgr.assignedEmployees.length} assigned employee(s) and ${pendingApprovals} pending approval(s). Choose how to resolve dependencies before changing status.`,
          requiresResolution: true,
          assignedEmployees: mgr.assignedEmployees.map((e) => ({
            id: e.id,
            employeeCode: e.employeeCode,
            fullName: e.fullName,
            accountStatus: e.user.accountStatus,
          })),
          pendingApprovalsCount: pendingApprovals,
        });
        return;
      }
      if (resolutionMode === 'TRANSFER') {
        if (!targetManagerId || targetManagerId === mgr.id) {
          res.status(400).json({ error: 'Select a valid different active target manager.' });
          return;
        }
        const foundTarget = await prisma.managerProfile.findFirst({
          where: {
            id: String(targetManagerId),
            user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null },
          },
          select: { id: true, fullName: true },
        });
        if (!foundTarget) {
          res.status(404).json({ error: 'Target active manager not found.' });
          return;
        }
        targetMgrRecord = foundTarget;
      }
    }

    await prisma.$transaction(async (tx) => {
      if (
        deactivating &&
        (resolutionMode === 'TRANSFER' || resolutionMode === 'UNASSIGN_TO_ADMIN')
      ) {
        await resolveManagerDependenciesInTx(tx, {
          sourceManagerId: mgr.id,
          sourceManagerName: mgr.fullName,
          resolutionMode,
          targetManager: targetMgrRecord,
          adminUserId: req.auth!.userId,
          ipAddress: req.ip,
          reasonLabel: 'manager status change',
        });
      }

      const emailChanged = Boolean(normalizedEmail && normalizedEmail !== mgr.user.email);
      if (emailChanged || (accountStatus && Object.values(AccountStatus).includes(accountStatus))) {
        await tx.user.update({
          where: { id: mgr.userId },
          data: {
            ...(emailChanged ? { email: normalizedEmail } : {}),
            ...(accountStatus && Object.values(AccountStatus).includes(accountStatus)
              ? { accountStatus, ...(accountStatus === AccountStatus.ACTIVE ? { deletedAt: null } : {}) }
              : {}),
          },
        });
        if (emailChanged || (accountStatus && accountStatus !== AccountStatus.ACTIVE)) {
          await tx.session.updateMany({
            where: { userId: mgr.userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }
      await tx.managerProfile.update({
        where: { id: mgr.id },
        data: {
          ...(fullName ? { fullName: String(fullName).trim() } : {}),
          ...(phoneNumber ? { phoneNumber: String(phoneNumber).trim() } : {}),
          ...(department ? { department: String(department).trim() } : {}),
          ...(designation ? { designation: String(designation).trim() } : {}),
          ...(parsedJoiningDate ? { dateOfJoining: parsedJoiningDate } : {}),
        },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_UPDATED_MANAGER',
        entityType: 'MANAGER_PROFILE',
        entityId: mgr.id,
        newValue: {
          fullName,
          ...(normalizedEmail ? { email: normalizedEmail } : {}),
          department,
          designation,
          ...(parsedJoiningDate ? { dateOfJoining: formatDateISO(parsedJoiningDate) } : {}),
          accountStatus,
        },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'account.updated',
      targetUserId: mgr.userId,
    });

    res.json({ message: 'Manager record updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post('/managers/:id/activate', async (req, res, next) => {
  try {
    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, email: true, accountStatus: true } } },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: mgr.userId },
        data: { accountStatus: AccountStatus.ACTIVE, deletedAt: null },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_ACTIVATED_MANAGER',
        entityType: 'USER',
        entityId: mgr.userId,
        previousValue: { accountStatus: mgr.user.accountStatus },
        newValue: { accountStatus: AccountStatus.ACTIVE },
        ipAddress: req.ip,
        tx,
      });
      await createNotification({
        userId: mgr.userId,
        notificationType: 'ACCOUNT_ACTIVATED',
        title: 'Manager Account Activated',
        message: 'Your LCAPTECH manager account has been activated by an Administrator.',
        linkPath: '/manager/dashboard',
        emailTo: mgr.user.email,
        tx,
      });
    });

    publishPortalEvent({
      type: 'account.updated',
      targetUserId: mgr.userId,
    });

    res.json({ message: `Manager account activated for ${mgr.fullName}.` });
  } catch (err) {
    next(err);
  }
});

router.post('/managers/:id/deactivate', async (req, res, next) => {
  try {
    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, email: true, accountStatus: true } },
        assignedEmployees: {
          where: { user: { deletedAt: null } },
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            user: { select: { accountStatus: true } },
          },
        },
      },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    const resolutionMode = req.body?.resolutionMode as
      | 'TRANSFER'
      | 'UNASSIGN_TO_ADMIN'
      | undefined;
    const targetManagerId = req.body?.targetManagerId
      ? String(req.body.targetManagerId)
      : undefined;

    const pendingApprovals = await prisma.workLog.count({
      where: {
        reportingManagerId: mgr.id,
        approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
      },
    });

    if ((mgr.assignedEmployees.length > 0 || pendingApprovals > 0) && !resolutionMode) {
      res.status(409).json({
        error: `Manager has ${mgr.assignedEmployees.length} assigned employee(s) and ${pendingApprovals} pending approval(s). Choose how to resolve dependencies before deactivation.`,
        requiresResolution: true,
        assignedEmployees: mgr.assignedEmployees.map((e) => ({
          id: e.id,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          accountStatus: e.user.accountStatus,
        })),
        pendingApprovalsCount: pendingApprovals,
      });
      return;
    }

    let targetMgrRecord: { id: string; fullName: string } | null = null;
    if (resolutionMode === 'TRANSFER') {
      if (!targetManagerId || targetManagerId === mgr.id) {
        res.status(400).json({ error: 'Select a valid different active target manager.' });
        return;
      }
      targetMgrRecord = await prisma.managerProfile.findFirst({
        where: {
          id: targetManagerId,
          user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null },
        },
        select: { id: true, fullName: true },
      });
      if (!targetMgrRecord) {
        res.status(404).json({ error: 'Target active manager not found.' });
        return;
      }
    }

    await prisma.$transaction(async (tx) => {
      if (resolutionMode === 'TRANSFER' || resolutionMode === 'UNASSIGN_TO_ADMIN') {
        await resolveManagerDependenciesInTx(tx, {
          sourceManagerId: mgr.id,
          sourceManagerName: mgr.fullName,
          resolutionMode,
          targetManager: targetMgrRecord,
          adminUserId: req.auth!.userId,
          ipAddress: req.ip,
          reasonLabel: 'manager deactivation',
        });
      }

      await tx.user.update({
        where: { id: mgr.userId },
        data: { accountStatus: AccountStatus.INACTIVE },
      });
      await tx.session.updateMany({
        where: { userId: mgr.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_DEACTIVATED_MANAGER',
        entityType: 'USER',
        entityId: mgr.userId,
        previousValue: { accountStatus: mgr.user.accountStatus },
        newValue: {
          accountStatus: AccountStatus.INACTIVE,
          resolutionMode: resolutionMode || 'NONE',
        },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'account.updated',
      targetUserId: mgr.userId,
    });

    res.json({ message: `Manager account deactivated for ${mgr.fullName}.` });
  } catch (err) {
    next(err);
  }
});

router.delete('/managers/:id', async (req, res, next) => {
  try {
    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: {
        assignedEmployees: {
          where: { user: { deletedAt: null } },
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            user: { select: { accountStatus: true } },
          },
        },
        _count: { select: { workLogs: true } },
      },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    const expectedPhrase = `DELETE ${mgr.managerCode}`;
    const providedPhrase = String(
      req.body?.confirmationPhrase ?? req.query?.confirmationPhrase ?? ''
    ).trim();
    if (providedPhrase !== expectedPhrase) {
      res.status(400).json({
        error: `Confirmation phrase mismatch. Please enter "${expectedPhrase}" exactly to confirm removal.`,
      });
      return;
    }

    const resolutionMode = req.body?.resolutionMode as
      | 'TRANSFER'
      | 'UNASSIGN_TO_ADMIN'
      | undefined;
    const targetManagerId = req.body?.targetManagerId
      ? String(req.body.targetManagerId)
      : undefined;

    const pendingApprovals = await prisma.workLog.count({
      where: {
        reportingManagerId: mgr.id,
        approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
      },
    });

    if ((mgr.assignedEmployees.length > 0 || pendingApprovals > 0) && !resolutionMode) {
      res.status(409).json({
        error: `Manager has ${mgr.assignedEmployees.length} assigned employee(s) and ${pendingApprovals} pending approval(s). Choose how to resolve dependencies before archiving.`,
        requiresResolution: true,
        assignedEmployees: mgr.assignedEmployees.map((e) => ({
          id: e.id,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          accountStatus: e.user.accountStatus,
        })),
        pendingApprovalsCount: pendingApprovals,
      });
      return;
    }

    let targetMgrRecord: { id: string; fullName: string } | null = null;
    if (resolutionMode === 'TRANSFER') {
      if (!targetManagerId || targetManagerId === mgr.id) {
        res.status(400).json({ error: 'Select a valid different active target manager.' });
        return;
      }
      targetMgrRecord = await prisma.managerProfile.findFirst({
        where: {
          id: targetManagerId,
          user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null },
        },
        select: { id: true, fullName: true },
      });
      if (!targetMgrRecord) {
        res.status(404).json({ error: 'Target active manager not found.' });
        return;
      }
    }

    // Preserve historical employee approval records permanently via soft archival
    await prisma.$transaction(async (tx) => {
      if (resolutionMode === 'TRANSFER' || resolutionMode === 'UNASSIGN_TO_ADMIN') {
        await resolveManagerDependenciesInTx(tx, {
          sourceManagerId: mgr.id,
          sourceManagerName: mgr.fullName,
          resolutionMode,
          targetManager: targetMgrRecord,
          adminUserId: req.auth!.userId,
          ipAddress: req.ip,
          reasonLabel: 'manager removal',
        });
      }

      await tx.user.update({
        where: { id: mgr.userId },
        data: { accountStatus: AccountStatus.ARCHIVED, deletedAt: new Date() },
      });
      await tx.session.updateMany({
        where: { userId: mgr.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'MANAGER_ARCHIVED',
        entityType: 'MANAGER_PROFILE',
        entityId: mgr.id,
        newValue: {
          managerCode: mgr.managerCode,
          resolutionMode: resolutionMode || 'NONE',
        },
        ipAddress: req.ip,
        tx,
      });
    });

    publishPortalEvent({
      type: 'account.updated',
      targetUserId: mgr.userId,
    });

    res.json({
      message: `${mgr.fullName} (${mgr.managerCode}) archived cleanly while preserving all historical approval and audit records.`,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/managers/:id/reset-password', async (req, res, next) => {
  try {
    if (env.isProduction) {
      res.status(400).json({
        error:
          'Resetting password to registered email is only permitted in local development. Use Save Password to set a secure password in production.',
      });
      return;
    }

    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    const emailAsPassword = mgr.user.email.trim().toLowerCase();
    const passwordHash = await hashPassword(emailAsPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: mgr.userId },
        data: { passwordHash, mustChangePassword: false, failedLoginAttempts: 0, lockedUntil: null },
      });
      await tx.session.updateMany({
        where: { userId: mgr.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_RESET_MANAGER_PASSWORD_TO_EMAIL',
        entityType: 'USER',
        entityId: mgr.userId,
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({
      message: 'Manager password reset to registered email and previous sessions invalidated.',
      resetToEmail: true,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/managers/:id/unlock', async (req, res, next) => {
  try {
    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: mgr.userId },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_UNLOCKED_MANAGER_ACCOUNT',
        entityType: 'USER',
        entityId: mgr.userId,
        previousValue: {
          failedLoginAttempts: mgr.user.failedLoginAttempts,
          lockedUntil: mgr.user.lockedUntil,
        },
        newValue: { failedLoginAttempts: 0, lockedUntil: null },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({
      message: 'Manager account unlocked and failed login attempts reset.',
      failedLoginAttempts: 0,
      lockedUntil: null,
      isLocked: false,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/managers/:id/password', async (req, res, next) => {
  try {
    const mgr = await prisma.managerProfile.findUnique({
      where: { id: req.params.id },
      include: { user: true },
    });
    if (!mgr) {
      res.status(404).json({ error: 'Manager not found.' });
      return;
    }

    const newPassword = String(req.body?.newPassword || '').trim();
    const confirmNewPassword = String(req.body?.confirmNewPassword || '').trim();
    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    if (confirmNewPassword && newPassword !== confirmNewPassword) {
      res.status(400).json({ error: 'New password and confirmation do not match.' });
      return;
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: mgr.userId },
        data: { passwordHash, mustChangePassword: false, failedLoginAttempts: 0, lockedUntil: null },
      });
      await tx.session.updateMany({
        where: { userId: mgr.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_CHANGED_MANAGER_PASSWORD',
        entityType: 'USER',
        entityId: mgr.userId,
        newValue: { managerId: mgr.id, passwordUpdated: true },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({
      message: 'Manager password updated and previous login sessions invalidated.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/assign-manager', async (req, res, next) => {
  try {
    const employeeId = String(req.body?.employeeId || '');
    const managerId = req.body?.managerId ? String(req.body.managerId) : null;
    const transferPendingApprovals = Boolean(req.body?.transferPendingApprovals);

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: employeeId },
      include: { user: { select: { id: true } } },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    let managerUser: { id: string; fullName: string } | null = null;
    if (managerId) {
      const mgr = await prisma.managerProfile.findFirst({
        where: { id: managerId, user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null } },
      });
      if (!mgr) {
        res.status(404).json({ error: 'Target active manager not found.' });
        return;
      }
      managerUser = { id: mgr.userId, fullName: mgr.fullName };
    }

    await prisma.$transaction(async (tx) => {
      await tx.managerAssignment.updateMany({
        where: { employeeId: emp.id, effectiveTo: null },
        data: { effectiveTo: new Date() },
      });
      if (managerId) {
        await tx.managerAssignment.create({
          data: {
            employeeId: emp.id,
            managerId,
            assignedBy: req.auth!.userId,
          },
        });
      }

      await tx.employeeProfile.update({
        where: { id: emp.id },
        data: { reportingManagerId: managerId, pendingReportingManagerId: null },
      });

      if (transferPendingApprovals && managerId) {
        await tx.workLog.updateMany({
          where: {
            employeeId: emp.id,
            approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
          },
          data: { reportingManagerId: managerId },
        });
      }

      await createNotification({
        userId: emp.user.id,
        notificationType: 'REPORTING_MANAGER_ASSIGNED',
        title: 'Reporting Manager Assignment Updated',
        message: managerUser
          ? `${managerUser.fullName} has been assigned as your reporting manager.`
          : 'Your reporting manager assignment was removed by Admin.',
        linkPath: '/employee/dashboard?tab=profile',
        tx,
      });

      if (managerUser) {
        await createNotification({
          userId: managerUser.id,
          notificationType: 'NEW_EMPLOYEE_ASSIGNED',
          title: 'New Employee Assigned',
          message: `${emp.fullName} (${emp.employeeCode}) has been assigned to your team.`,
          relatedRecordId: emp.id,
          linkPath: '/manager/dashboard?tab=team',
          tx,
        });
      }

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'MANAGER_ASSIGNED',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: emp.id,
        newValue: { managerId, transferPendingApprovals },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Reporting manager assignment updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post('/managers/:id/transfer', async (req, res, next) => {
  try {
    const sourceId = req.params.id;
    const targetManagerId = String(req.body?.targetManagerId || '');
    if (!targetManagerId || targetManagerId === sourceId) {
      res.status(400).json({ error: 'Select a valid different target active manager.' });
      return;
    }

    const targetMgr = await prisma.managerProfile.findFirst({
      where: { id: targetManagerId, user: { accountStatus: AccountStatus.ACTIVE, deletedAt: null } },
    });
    if (!targetMgr) {
      res.status(404).json({ error: 'Target active manager not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      const assigned = await tx.employeeProfile.findMany({
        where: { reportingManagerId: sourceId },
        select: { id: true, userId: true },
      });

      await tx.managerAssignment.updateMany({
        where: { managerId: sourceId, effectiveTo: null },
        data: { effectiveTo: new Date() },
      });

      for (const emp of assigned) {
        await tx.managerAssignment.create({
          data: {
            employeeId: emp.id,
            managerId: targetManagerId,
            assignedBy: req.auth!.userId,
          },
        });
        await createNotification({
          userId: emp.userId,
          notificationType: 'REPORTING_MANAGER_ASSIGNED',
          title: 'Reporting Manager Transferred',
          message: `You have been transferred to ${targetMgr.fullName}.`,
          tx,
        });
      }

      await tx.employeeProfile.updateMany({
        where: { reportingManagerId: sourceId },
        data: { reportingManagerId: targetManagerId },
      });

      await tx.workLog.updateMany({
        where: {
          reportingManagerId: sourceId,
          approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
        },
        data: { reportingManagerId: targetManagerId },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'MANAGER_TEAM_TRANSFERRED',
        entityType: 'MANAGER_PROFILE',
        entityId: sourceId,
        newValue: { targetManagerId, employeeCount: assigned.length },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'All active employees and pending approvals transferred successfully.' });
  } catch (err) {
    next(err);
  }
});

/**
 * WORK LOG MONITORING & ADMIN FINAL APPROVAL (MODULE 3)
 */
router.get('/work-logs', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const managerId = typeof req.query.managerId === 'string' ? req.query.managerId : undefined;
    const period = typeof req.query.period === 'string' ? req.query.period : undefined;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;

    let dateFilter: Prisma.DateTimeFilter | undefined;
    if ((from && to) || (month && /^\d{4}-\d{2}$/.test(month)) || period) {
      const { start, end } = resolveDateRange({ period, from, to, month });
      dateFilter = { gte: start, lte: end };
    }

    let statusFilter: Prisma.EnumWorkLogApprovalStatusFilter | WorkLogApprovalStatus | undefined;
    if (status === 'AWAITING_ADMIN') {
      statusFilter = {
        in: [WorkLogApprovalStatus.MANAGER_APPROVED, WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL],
      };
    } else if (status && Object.values(WorkLogApprovalStatus).includes(status as WorkLogApprovalStatus)) {
      statusFilter = status as WorkLogApprovalStatus;
    }

    const logs = await prisma.workLog.findMany({
      where: {
        ...(statusFilter ? { approvalStatus: statusFilter } : {}),
        ...(employeeId ? { employeeId } : {}),
        ...(managerId ? { reportingManagerId: managerId } : {}),
        ...(dateFilter ? { workDate: dateFilter } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            salaryRates: { orderBy: { effectiveFrom: 'desc' } },
        clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
          },
        },
        reportingManager: { select: { id: true, fullName: true } },
        history: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
      orderBy: [{ workDate: 'desc' }],
      take: 250,
    });

    res.json({
      workLogs: logs.map((l) => {
        const rate = findApplicableRateForDate(l.employee.salaryRates, l.workDate);
        const payableAmount = rate ? multiplyHoursAndRate(l.hoursWorked, rate).toFixed(2) : '0.00';
        const { salaryRates: _omitRates, ...empPublic } = l.employee;
        return {
          ...l,
          employee: empPublic,
          workDate: formatDateISO(l.workDate),
          hoursWorked: Number(l.hoursWorked).toFixed(2),
          hasAttachment: Boolean(l.attachmentPath),
          hourlyRate: rate ? rate.toFixed(2) : null,
          calculatedPayableAmount: payableAmount,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/work-logs/:id/attachment', async (req, res, next) => {
  try {
    const log = await prisma.workLog.findUnique({ where: { id: String(req.params.id) } });
    if (!log || !storedAttachmentExists(log.attachmentPath)) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    sendStoredAttachment(res, log.attachmentPath!, log.attachmentName || 'worklog-attachment');
  } catch (err) {
    next(err);
  }
});

router.post('/work-logs/:id/approve', async (req, res, next) => {
  try {
    const log = await prisma.workLog.findUnique({
      where: { id: String(req.params.id) },
      include: {
        employee: { include: { user: { select: { id: true, email: true } } } },
        reportingManager: { select: { fullName: true } },
      },
    });
    if (!log) {
      res.status(404).json({ error: 'Work log not found.' });
      return;
    }

    const eligibleForAdmin: WorkLogApprovalStatus[] = [
      WorkLogApprovalStatus.MANAGER_APPROVED,
      WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL,
    ];
    if (!eligibleForAdmin.includes(log.approvalStatus)) {
      res.status(409).json({
        error: 'Only manager-approved work logs are eligible for final Admin approval.',
      });
      return;
    }

    const remarks = String(req.body?.remarks || '').trim() || null;
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.workLog.update({
        where: { id: log.id },
        data: {
          approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
          adminApprovedAt: now,
          adminApprovedBy: req.auth!.userId,
          adminRemarks: remarks,
          approvedAt: now,
          approvedBy: req.auth!.userId,
          rejectionReason: null,
        },
      });

      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: 'FINAL_APPROVED_BY_ADMIN',
          previousStatus: log.approvalStatus,
          newStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
          performedBy: req.auth!.userId,
          remarks,
        },
      });

      await createNotification({
        userId: log.employee.user.id,
        notificationType: 'WORK_LOG_ADMIN_APPROVED',
        title: 'Work Log Final Approved by Admin',
        message: `Your ${Number(log.hoursWorked).toFixed(2)} hrs log for ${formatDateISO(log.workDate)} received final Admin approval and is included in payable salary.`,
        relatedRecordId: log.id,
        linkPath: '/employee/dashboard?tab=salary',
        emailTo: log.employee.user.email,
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'WORK_LOG_ADMIN_APPROVED',
        entityType: 'WORK_LOG',
        entityId: log.id,
        newValue: { approvalStatus: 'ADMIN_APPROVED', workDate: formatDateISO(log.workDate), remarks },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Work log received final Admin approval for payroll.' });
  } catch (err) {
    next(err);
  }
});

router.post('/work-logs/:id/reject', async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      res.status(400).json({ error: 'Rejection reason (at least 5 characters) is required.' });
      return;
    }

    const log = await prisma.workLog.findUnique({
      where: { id: String(req.params.id) },
      include: {
        employee: { include: { user: { select: { id: true, email: true } } } },
        reportingManager: { include: { user: { select: { id: true } } } },
      },
    });
    if (!log) {
      res.status(404).json({ error: 'Work log not found.' });
      return;
    }
    if (log.paymentStatus !== WorkLogPaymentStatus.UNPAID) {
      res.status(409).json({ error: 'Calculated or paid work logs cannot be rejected.' });
      return;
    }

    const eligible: WorkLogApprovalStatus[] = [
      WorkLogApprovalStatus.MANAGER_APPROVED,
      WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL,
    ];
    if (!eligible.includes(log.approvalStatus)) {
      res.status(409).json({ error: 'Only manager-approved work logs can be rejected by Admin.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.workLog.update({
        where: { id: log.id },
        data: {
          approvalStatus: WorkLogApprovalStatus.ADMIN_REJECTED,
          adminRemarks: reason,
          rejectionReason: reason,
        },
      });

      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: 'REJECTED_BY_ADMIN',
          previousStatus: log.approvalStatus,
          newStatus: WorkLogApprovalStatus.ADMIN_REJECTED,
          performedBy: req.auth!.userId,
          remarks: reason,
        },
      });

      await createNotification({
        userId: log.employee.user.id,
        notificationType: 'WORK_LOG_ADMIN_REJECTED',
        title: 'Work Log Rejected by Admin',
        message: `Admin rejected your ${formatDateISO(log.workDate)} work log: "${reason}".`,
        relatedRecordId: log.id,
        linkPath: '/employee/dashboard?tab=worklogs',
        emailTo: log.employee.user.email,
        tx,
      });

      if (log.reportingManager?.user) {
        await createNotification({
          userId: log.reportingManager.user.id,
          notificationType: 'WORK_LOG_ADMIN_REJECTED',
          title: 'Admin Rejected Approved Work Log',
          message: `Admin rejected ${log.employee.fullName}'s log (${formatDateISO(log.workDate)}): "${reason}".`,
          relatedRecordId: log.id,
          linkPath: '/manager/dashboard?tab=history',
          tx,
        });
      }

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'WORK_LOG_ADMIN_REJECTED',
        entityType: 'WORK_LOG',
        entityId: log.id,
        newValue: { approvalStatus: 'ADMIN_REJECTED', reason },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Work log rejected by Admin and feedback sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/work-logs/:id/return-for-review', async (req, res, next) => {
  try {
    const remarks = String(req.body?.remarks || req.body?.reason || '').trim();
    if (remarks.length < 5) {
      res.status(400).json({ error: 'Review remarks (at least 5 characters) are required.' });
      return;
    }

    const log = await prisma.workLog.findUnique({
      where: { id: String(req.params.id) },
      include: {
        employee: { include: { user: { select: { id: true } } } },
        reportingManager: { include: { user: { select: { id: true } } } },
      },
    });
    if (!log) {
      res.status(404).json({ error: 'Work log not found.' });
      return;
    }
    if (log.paymentStatus !== WorkLogPaymentStatus.UNPAID) {
      res.status(409).json({ error: 'Calculated or paid work logs cannot be returned.' });
      return;
    }

    const eligible: WorkLogApprovalStatus[] = [
      WorkLogApprovalStatus.MANAGER_APPROVED,
      WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL,
    ];
    if (!eligible.includes(log.approvalStatus)) {
      res.status(409).json({ error: 'Only manager-approved work logs can be returned for review.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.workLog.update({
        where: { id: log.id },
        data: {
          approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
          managerApprovedAt: null,
          managerApprovedBy: null,
          adminRemarks: remarks,
          rejectionReason: remarks,
        },
      });

      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: 'RETURNED_FOR_REVIEW_BY_ADMIN',
          previousStatus: log.approvalStatus,
          newStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
          performedBy: req.auth!.userId,
          remarks,
        },
      });

      if (log.reportingManager?.user) {
        await createNotification({
          userId: log.reportingManager.user.id,
          notificationType: 'WORK_LOG_RETURNED_FOR_REVIEW',
          title: 'Work Log Returned for Manager Review',
          message: `Admin returned ${log.employee.fullName}'s log (${formatDateISO(log.workDate)}) for review: "${remarks}".`,
          relatedRecordId: log.id,
          linkPath: '/manager/dashboard?tab=pending',
          tx,
        });
      }

      await createNotification({
        userId: log.employee.user.id,
        notificationType: 'WORK_LOG_RETURNED_FOR_REVIEW',
        title: 'Work Log Returned for Manager Review',
        message: `Admin returned your ${formatDateISO(log.workDate)} work log to your manager for review: "${remarks}".`,
        relatedRecordId: log.id,
        linkPath: '/employee/dashboard?tab=history',
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'WORK_LOG_RETURNED_FOR_REVIEW',
        entityType: 'WORK_LOG',
        entityId: log.id,
        newValue: { approvalStatus: 'PENDING_MANAGER_APPROVAL', remarks },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Work log returned to reporting manager for review.' });
  } catch (err) {
    next(err);
  }
});

router.post('/work-logs/bulk-approve', async (req, res, next) => {
  try {
    const workLogIds = Array.isArray(req.body?.workLogIds)
      ? req.body.workLogIds.map(String)
      : [];
    if (workLogIds.length === 0) {
      res.status(400).json({ error: 'Select at least one manager-approved work log.' });
      return;
    }

    const logs = await prisma.workLog.findMany({
      where: {
        id: { in: workLogIds },
        approvalStatus: {
          in: [WorkLogApprovalStatus.MANAGER_APPROVED, WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL],
        },
      },
      include: { employee: { include: { user: { select: { id: true } } } } },
    });

    if (logs.length === 0) {
      res.status(404).json({ error: 'No eligible manager-approved work logs found.' });
      return;
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      for (const log of logs) {
        await tx.workLog.update({
          where: { id: log.id },
          data: {
            approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
            adminApprovedAt: now,
            adminApprovedBy: req.auth!.userId,
            approvedAt: now,
            approvedBy: req.auth!.userId,
            rejectionReason: null,
          },
        });

        await tx.workLogHistory.create({
          data: {
            workLogId: log.id,
            action: 'BULK_APPROVED_BY_ADMIN',
            previousStatus: log.approvalStatus,
            newStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
            performedBy: req.auth!.userId,
          },
        });

        await createNotification({
          userId: log.employee.user.id,
          notificationType: 'WORK_LOG_ADMIN_APPROVED',
          title: 'Work Log Final Approved by Admin',
          message: `Your ${Number(log.hoursWorked).toFixed(2)} hrs log on ${formatDateISO(log.workDate)} received final Admin approval.`,
          relatedRecordId: log.id,
          linkPath: '/employee/dashboard?tab=salary',
          tx,
        });
      }

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'WORK_LOGS_ADMIN_BULK_APPROVED',
        entityType: 'WORK_LOG',
        entityId: logs.map((l) => l.id).join(','),
        newValue: { count: logs.length },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({
      approvedCount: logs.length,
      message: `${logs.length} work log(s) received final Admin approval.`,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * HOURLY SALARY RATES (WITH HISTORICAL INTEGRITY)
 */
router.get('/salary-rates/:employeeId', async (req, res, next) => {
  try {
    const rates = await prisma.salaryRate.findMany({
      where: { employeeId: req.params.employeeId },
      orderBy: { effectiveFrom: 'desc' },
    });
    res.json({
      rates: rates.map((r) => ({
        ...r,
        hourlyRate: r.hourlyRate.toString(),
        effectiveFrom: formatDateISO(r.effectiveFrom),
        effectiveTo: r.effectiveTo ? formatDateISO(r.effectiveTo) : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/salary-rates', async (req, res, next) => {
  try {
    const parsed = salaryRateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid salary rate.' });
      return;
    }

    const { employeeId, hourlyRate, effectiveFrom } = parsed.data;
    const effectiveFromDate = parseDateISO(effectiveFrom);

    const emp = await prisma.employeeProfile.findUnique({ where: { id: employeeId } });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const created = await prisma.$transaction(async (tx) => {
      const existingRates = await tx.salaryRate.findMany({
        where: { employeeId },
        orderBy: { effectiveFrom: 'desc' },
      });

      const latest = existingRates[0];
      if (latest) {
        if (effectiveFromDate <= latest.effectiveFrom) {
          throw new Error(
            `Effective date must be after the latest rate start date (${formatDateISO(latest.effectiveFrom)}).`
          );
        }
        const dayBeforeNew = new Date(effectiveFromDate.getTime() - 86400000);
        await tx.salaryRate.update({
          where: { id: latest.id },
          data: { effectiveTo: dayBeforeNew },
        });
      }

      const rate = await tx.salaryRate.create({
        data: {
          employeeId,
          hourlyRate: new Prisma.Decimal(hourlyRate.toFixed(2)),
          currency: 'INR',
          effectiveFrom: effectiveFromDate,
          createdBy: req.auth!.userId,
        },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'SALARY_RATE_SET',
        entityType: 'SALARY_RATE',
        entityId: rate.id,
        previousValue: latest ? { hourlyRate: latest.hourlyRate.toString() } : null,
        newValue: { employeeId, hourlyRate: hourlyRate.toFixed(2), effectiveFrom },
        ipAddress: req.ip,
        tx,
      });

      return rate;
    });

    res.status(201).json({
      rate: {
        ...created,
        hourlyRate: created.hourlyRate.toString(),
        effectiveFrom: formatDateISO(created.effectiveFrom),
        effectiveTo: null,
      },
    });
  } catch (err: any) {
    if (err?.message?.includes('Effective date')) {
      res.status(409).json({ error: err.message });
      return;
    }
    next(err);
  }
});

/**
 * PAYROLL SUMMARY & CALCULATION (ONLY ADMIN_APPROVED + UNPAID WORK HOURS)
 */
router.get('/salary-summary', async (req, res, next) => {
  try {
    const period = typeof req.query.period === 'string' ? req.query.period : 'month';
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const managerId = typeof req.query.managerId === 'string' ? req.query.managerId : undefined;
    const { start, end } = resolveDateRange({ period, from, to, month });

    const employees = await prisma.employeeProfile.findMany({
      where: {
        user: { deletedAt: null },
        ...(employeeId ? { id: employeeId } : {}),
        ...(managerId ? { reportingManagerId: managerId } : {}),
      },
      include: {
        user: { select: { email: true, accountStatus: true } },
        reportingManager: { select: { id: true, fullName: true } },
        bankDetails: true,
        salaryRates: { orderBy: { effectiveFrom: 'desc' } },
        clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
        workLogs: {
          where: { workDate: { gte: start, lte: end } },
          include: { payrollItem: true },
        },
        payrollRecords: {
          where: { payrollStatus: { in: [PayrollStatus.CALCULATED, PayrollStatus.PAYMENT_PENDING] } },
          orderBy: { createdAt: 'desc' },
        },
        payments: {
          include: {
            payroll: { select: { periodStart: true, periodEnd: true, totalApprovedHours: true } },
            receipt: { select: { id: true, receiptNumber: true } },
          },
          orderBy: { paymentDate: 'desc' },
          take: 10,
        },
      },
      orderBy: { fullName: 'asc' },
    });

    const summaries = employees.map((emp) => {
      const submittedHours = sumDecimals(
        emp.workLogs.filter((l) => l.approvalStatus !== WorkLogApprovalStatus.DRAFT).map((l) => l.hoursWorked)
      );
      const managerApprovedHours = sumDecimals(
        emp.workLogs
          .filter(
            (l) =>
              l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
              l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
              l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
          )
          .map((l) => l.hoursWorked)
      );
      const adminApprovedHours = sumDecimals(
        emp.workLogs
          .filter((l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED)
          .map((l) => l.hoursWorked)
      );
      const rejectedHours = sumDecimals(
        emp.workLogs
          .filter(
            (l) =>
              l.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
              l.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED
          )
          .map((l) => l.hoursWorked)
      );
      const pendingHours = sumDecimals(
        emp.workLogs
          .filter(
            (l) =>
              l.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL ||
              l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
              l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
              l.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION
          )
          .map((l) => l.hoursWorked)
      );
      const paidHours = sumDecimals(
        emp.workLogs
          .filter((l) => l.paymentStatus === WorkLogPaymentStatus.PAID)
          .map((l) => l.hoursWorked)
      );
      const eligibleUnpaidLogs = emp.workLogs.filter(
        (l) =>
          l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED &&
          l.paymentStatus === WorkLogPaymentStatus.UNPAID &&
          !l.payrollItem
      );
      const unpaidEligibleHours = sumDecimals(eligibleUnpaidLogs.map((l) => l.hoursWorked));

      const estimatedUnbilledGross = sumDecimals(
        eligibleUnpaidLogs.map((l) => {
          const rate = findApplicableRateForDate(emp.salaryRates, l.workDate);
          return rate ? multiplyHoursAndRate(l.hoursWorked, rate) : new Prisma.Decimal(0);
        })
      );
      const pendingPayrollNet = sumDecimals(emp.payrollRecords.map((p) => p.netSalary));
      const outstandingBalance = fromPaise(toPaise(estimatedUnbilledGross) + toPaise(pendingPayrollNet));
      const previouslyPaidSalary = sumDecimals(
        emp.payments
          .filter((p) => p.paymentDate >= start && p.paymentDate <= end)
          .map((p) => p.amount)
      );
      const totalSalaryEarned = fromPaise(toPaise(previouslyPaidSalary) + toPaise(outstandingBalance));
      const workLogsBreakdown = emp.workLogs
        .slice()
        .sort((a, b) => a.workDate.getTime() - b.workDate.getTime())
        .map((l) => {
          const rate = findApplicableRateForDate(emp.salaryRates, l.workDate);
          const amt = rate ? multiplyHoursAndRate(l.hoursWorked, rate) : new Prisma.Decimal(0);
          return {
            id: l.id,
            workDate: formatDateISO(l.workDate),
            hoursWorked: Number(l.hoursWorked).toFixed(2),
            hourlyRate: rate ? rate.toFixed(2) : null,
            calculatedAmount: amt.toFixed(2),
            approvalStatus: l.approvalStatus,
            paymentStatus: l.paymentStatus,
            workDescription: l.workDescription,
          };
        });

      const totalWorkingDays = new Set(
        emp.workLogs
          .filter((l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED)
          .map((l) => formatDateISO(l.workDate))
      ).size;

      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.user.email,
        department: emp.department || 'Technology',
        designation: emp.designation || 'Team Member',
        reportingManagerName: emp.reportingManager?.fullName || 'Unassigned',
        currentHourlyRate: emp.salaryRates[0]?.hourlyRate?.toFixed(2) || null,
        totalWorkingDays,
        totalSubmittedHours: submittedHours.toFixed(2),
        managerApprovedHours: managerApprovedHours.toFixed(2),
        adminApprovedHours: adminApprovedHours.toFixed(2),
        rejectedHours: rejectedHours.toFixed(2),
        pendingHours: pendingHours.toFixed(2),
        previouslyPaidHours: paidHours.toFixed(2),
        unpaidEligibleHours: unpaidEligibleHours.toFixed(2),
        grossSalary: estimatedUnbilledGross.toFixed(2),
        netPayableSalary: outstandingBalance.toFixed(2),
        totalSalaryEarned: totalSalaryEarned.toFixed(2),
        previouslyPaidSalary: previouslyPaidSalary.toFixed(2),
        outstandingBalance: outstandingBalance.toFixed(2),
        workLogsBreakdown,
        bankDetails: emp.bankDetails
          ? {
              accountHolderName: emp.bankDetails.accountHolderName,
              bankName: emp.bankDetails.bankName,
              accountNumberMasked: maskAccountNumber(emp.bankDetails.accountLast4),
              ifscCode: emp.bankDetails.ifscCode,
              verificationStatus: emp.bankDetails.verificationStatus,
            }
          : null,
        pendingPayrolls: emp.payrollRecords.map((pr) => ({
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
        previousPayments: emp.payments.map((py) => ({
          id: py.id,
          amount: py.amount.toString(),
          paymentDate: formatDateISO(py.paymentDate),
          paymentMethod: py.paymentMethod,
          transactionReference: py.transactionReference,
          periodStart: formatDateISO(py.payroll.periodStart),
          periodEnd: formatDateISO(py.payroll.periodEnd),
          approvedHours: py.payroll.totalApprovedHours.toString(),
          receiptId: py.receipt?.id || null,
          receiptNumber: py.receipt?.receiptNumber || null,
        })),
      };
    });

    res.json({
      period: { from: formatDateISO(start), to: formatDateISO(end) },
      employees: summaries,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/payroll', async (req, res, next) => {
  try {
    setNoStoreHeaders(res);
    const sensitiveActive = isSensitiveSessionActive(req);
    const payrolls = await prisma.payrollRecord.findMany({
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            department: true,
            bankDetails: {
              select: {
                accountHolderName: true,
                bankName: true,
                encryptedAccountNumber: true,
                accountLast4: true,
                ifscCode: true,
                branchName: true,
                accountType: true,
                verificationStatus: true,
              },
            },
            salaryRates: { orderBy: { effectiveFrom: 'desc' }, take: 1 },
          },
        },
        payment: { include: { receipt: true } },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      sensitiveAccessVerified: sensitiveActive,
      payrolls: payrolls.map((p) => {
        const { bankDetails, salaryRates, ...empCore } = p.employee;
        const accountNumber =
          sensitiveActive && bankDetails?.encryptedAccountNumber
            ? decryptField(bankDetails.encryptedAccountNumber)
            : null;
        return {
          ...p,
          employee: {
            ...empCore,
            currentHourlyRate: salaryRates[0]?.hourlyRate?.toFixed(2) || null,
            bankDetails: bankDetails
              ? {
                  accountHolderName: bankDetails.accountHolderName,
                  bankName: bankDetails.bankName,
                  accountNumber,
                  accountNumberMasked: maskAccountNumber(bankDetails.accountLast4),
                  ifscCode: bankDetails.ifscCode,
                  branchName: bankDetails.branchName || '',
                  accountType: bankDetails.accountType || '',
                  verificationStatus: bankDetails.verificationStatus,
                }
              : null,
          },
          periodStart: formatDateISO(p.periodStart),
          periodEnd: formatDateISO(p.periodEnd),
          totalApprovedHours: p.totalApprovedHours.toString(),
          grossSalary: p.grossSalary.toString(),
          bonus: p.bonus.toString(),
          deductions: p.deductions.toString(),
          netSalary: p.netSalary.toString(),
          applicableHourlyRate: p.items[0]?.applicableHourlyRate?.toString() || salaryRates[0]?.hourlyRate?.toString() || '0.00',
          payment: p.payment
            ? {
                ...p.payment,
                amount: p.payment.amount.toString(),
                paymentDate: formatDateISO(p.payment.paymentDate),
              }
            : null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/payroll/calculate', async (req, res, next) => {
  try {
    const parsed = payrollCalculateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payroll inputs.' });
      return;
    }

    const { employeeId, periodStart, periodEnd, bonus, deductions } = parsed.data;
    const commitRecord = Boolean(req.body?.commitRecord);

    const start = parseDateISO(periodStart);
    const end = parseDateISO(periodEnd);
    if (start > end) {
      res.status(400).json({ error: 'Period start cannot be after period end.' });
      return;
    }

    const [emp, allLogsInRange, rates, _paymentsInRange, pendingPayrolls] = await Promise.all([
      prisma.employeeProfile.findUnique({
        where: { id: employeeId },
        include: {
          user: { select: { accountStatus: true } },
          reportingManager: { select: { id: true, fullName: true, designation: true, department: true } },
          bankDetails: true,
        },
      }),
      prisma.workLog.findMany({
        where: { employeeId, workDate: { gte: start, lte: end } },
        include: {
          payrollItem: {
            include: {
              payroll: { select: { id: true, payrollStatus: true } },
            },
          },
        },
        orderBy: { workDate: 'asc' },
      }),
      prisma.salaryRate.findMany({
        where: { employeeId },
        orderBy: { effectiveFrom: 'desc' },
      }),
      prisma.payment.findMany({
        where: { employeeId, paymentDate: { gte: start, lte: end } },
      }),
      prisma.payrollRecord.findMany({
        where: {
          employeeId,
          payrollStatus: { in: [PayrollStatus.CALCULATED, PayrollStatus.PAYMENT_PENDING] },
        },
      }),
    ]);

    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const totalSubmittedHours = sumDecimals(
      allLogsInRange
        .filter((l) => l.approvalStatus !== WorkLogApprovalStatus.DRAFT)
        .map((l) => l.hoursWorked)
    );
    const managerApprovedHours = sumDecimals(
      allLogsInRange
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
            l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
        )
        .map((l) => l.hoursWorked)
    );
    const adminApprovedHours = sumDecimals(
      allLogsInRange
        .filter((l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED)
        .map((l) => l.hoursWorked)
    );
    const totalRejectedHours = sumDecimals(
      allLogsInRange
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
            l.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED
        )
        .map((l) => l.hoursWorked)
    );
    const pendingHours = sumDecimals(
      allLogsInRange
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
            l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION
        )
        .map((l) => l.hoursWorked)
    );
    const previouslyPaidHours = sumDecimals(
      allLogsInRange
        .filter((l) => l.paymentStatus === WorkLogPaymentStatus.PAID)
        .map((l) => l.hoursWorked)
    );

    const eligibleLogs = allLogsInRange.filter(
      (l) =>
        l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED &&
        l.paymentStatus === WorkLogPaymentStatus.UNPAID &&
        !l.payrollItem
    );

    const eligibleHours = sumDecimals(eligibleLogs.map((l) => l.hoursWorked));

    const itemCalculations: Array<{
      workLogId: string;
      workDate: string;
      approvedHours: Prisma.Decimal;
      applicableHourlyRate: Prisma.Decimal;
      calculatedAmount: Prisma.Decimal;
    }> = [];

    for (const log of eligibleLogs) {
      const rate = findApplicableRateForDate(rates, log.workDate);
      if (!rate) {
        res.status(400).json({
          error: `No hourly salary rate configured for ${emp.fullName} on ${formatDateISO(log.workDate)}. Set an applicable salary rate first.`,
        });
        return;
      }
      const amt = multiplyHoursAndRate(log.hoursWorked, rate);
      itemCalculations.push({
        workLogId: log.id,
        workDate: formatDateISO(log.workDate),
        approvedHours: log.hoursWorked,
        applicableHourlyRate: rate,
        calculatedAmount: amt,
      });
    }

    const grossSalary = sumDecimals(itemCalculations.map((i) => i.calculatedAmount));
    const bonusDec = new Prisma.Decimal(bonus.toFixed(2));
    const dedDec = new Prisma.Decimal(deductions.toFixed(2));
    const netPaise = toPaise(grossSalary) + toPaise(bonusDec) - toPaise(dedDec);

    if (netPaise < 0n) {
      res.status(400).json({ error: 'Deductions cannot exceed gross salary plus bonus.' });
      return;
    }

    const netSalary = fromPaise(netPaise);
    const currentHourlyRate = rates[0]?.hourlyRate?.toFixed(2) || '0.00';

    const workingDaySet = new Set(
      allLogsInRange
        .filter(
          (l) =>
            l.approvalStatus !== WorkLogApprovalStatus.DRAFT &&
            l.approvalStatus !== WorkLogApprovalStatus.MANAGER_REJECTED &&
            l.approvalStatus !== WorkLogApprovalStatus.ADMIN_REJECTED
        )
        .map((l) => formatDateISO(l.workDate))
    );

    const adminApprovedLogsInRange = allLogsInRange.filter(
      (l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
    );
    const calcApprovedLogAmount = (l: (typeof adminApprovedLogsInRange)[number]) => {
      if (l.payrollItem) return l.payrollItem.calculatedAmount;
      const r = findApplicableRateForDate(rates, l.workDate);
      return r ? multiplyHoursAndRate(l.hoursWorked, r) : new Prisma.Decimal(0);
    };
    const isApprovedLogPaid = (l: (typeof adminApprovedLogsInRange)[number]) =>
      l.paymentStatus === WorkLogPaymentStatus.PAID ||
      l.payrollItem?.payroll?.payrollStatus === PayrollStatus.PAID;

    const totalEarnedSalary = sumDecimals(adminApprovedLogsInRange.map(calcApprovedLogAmount));
    const previouslyPaidSalary = sumDecimals(
      adminApprovedLogsInRange.filter(isApprovedLogPaid).map(calcApprovedLogAmount)
    );
    const pendingCalculatedNet = sumDecimals(pendingPayrolls.map((p) => p.netSalary));
    const outstandingSalaryBalance = fromPaise(
      toPaise(netSalary) + toPaise(pendingCalculatedNet)
    );

    const sensitiveActive = isSensitiveSessionActive(req);
    const bankAccountPlain =
      sensitiveActive && emp.bankDetails?.encryptedAccountNumber
        ? decryptField(emp.bankDetails.encryptedAccountNumber)
        : null;

    const dateWiseBreakdown = allLogsInRange
      .filter((l) => l.approvalStatus !== WorkLogApprovalStatus.DRAFT)
      .map((l) => {
        const rate =
          l.payrollItem?.applicableHourlyRate ?? findApplicableRateForDate(rates, l.workDate);
        const isAdminApproved = l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED;
        const calculatedAmount = isAdminApproved
          ? (l.payrollItem?.calculatedAmount ??
              (rate ? multiplyHoursAndRate(l.hoursWorked, rate) : new Prisma.Decimal(0)))
          : new Prisma.Decimal(0);
        return {
          id: l.id,
          workDate: formatDateISO(l.workDate),
          workDescription: l.workDescription,
          hoursWorked: Number(l.hoursWorked).toFixed(2),
          approvedHours: isAdminApproved ? Number(l.hoursWorked).toFixed(2) : '0.00',
          hourlyRate: rate ? rate.toFixed(2) : null,
          calculatedAmount: calculatedAmount.toFixed(2),
          approvalStatus: l.approvalStatus,
          paymentStatus: l.paymentStatus,
        };
      });

    if (!commitRecord) {
      res.json({
        preview: {
          employeeId: emp.id,
          employeeCode: emp.employeeCode,
          employeeName: emp.fullName,
          employmentStatus: emp.user.accountStatus,
          designation: emp.designation || 'Employee',
          department: emp.department || 'Technology',
          dateOfJoining: emp.dateOfJoining ? formatDateISO(emp.dateOfJoining) : '',
          reportingManager: emp.reportingManager,
          sensitiveAccessVerified: sensitiveActive,
          bankDetails: emp.bankDetails
            ? {
                accountHolderName: emp.bankDetails.accountHolderName,
                bankName: emp.bankDetails.bankName,
                accountNumber: bankAccountPlain,
                accountMasked: maskAccountNumber(emp.bankDetails.accountLast4),
                ifscCode: emp.bankDetails.ifscCode,
                branchName: emp.bankDetails.branchName || '',
                verificationStatus: emp.bankDetails.verificationStatus,
              }
            : null,
          periodStart,
          periodEnd,
          totalWorkingDays: workingDaySet.size,
          totalSubmittedHours: totalSubmittedHours.toFixed(2),
          managerApprovedHours: managerApprovedHours.toFixed(2),
          adminApprovedHours: adminApprovedHours.toFixed(2),
          totalApprovedHours: adminApprovedHours.toFixed(2),
          totalRejectedHours: totalRejectedHours.toFixed(2),
          rejectedHours: totalRejectedHours.toFixed(2),
          pendingHours: pendingHours.toFixed(2),
          previouslyPaidHours: previouslyPaidHours.toFixed(2),
          eligibleUnpaidHours: eligibleHours.toFixed(2),
          hourlyRate: currentHourlyRate,
          totalEarnedSalary: totalEarnedSalary.toFixed(2),
          grossSalary: grossSalary.toFixed(2),
          bonus: bonusDec.toFixed(2),
          deductions: dedDec.toFixed(2),
          netSalary: netSalary.toFixed(2),
          finalPayableSalary: netSalary.toFixed(2),
          previouslyPaidSalary: previouslyPaidSalary.toFixed(2),
          outstandingSalaryBalance: outstandingSalaryBalance.toFixed(2),
          eligibleCount: itemCalculations.length,
          dateWiseBreakdown,
        },
      });
      return;
    }

    if (itemCalculations.length === 0) {
      res.status(409).json({
        error: 'No Admin-approved unpaid work hours found in this period to generate payroll.',
      });
      return;
    }

    const savedPayroll = await prisma.$transaction(async (tx) => {
      const payroll = await tx.payrollRecord.create({
        data: {
          employeeId: emp.id,
          periodStart: start,
          periodEnd: end,
          totalApprovedHours: eligibleHours,
          grossSalary,
          bonus: bonusDec,
          deductions: dedDec,
          netSalary,
          payrollStatus: PayrollStatus.CALCULATED,
          createdBy: req.auth!.userId,
        },
      });

      for (const item of itemCalculations) {
        await tx.payrollItem.create({
          data: {
            payrollId: payroll.id,
            workLogId: item.workLogId,
            approvedHours: item.approvedHours,
            applicableHourlyRate: item.applicableHourlyRate,
            calculatedAmount: item.calculatedAmount,
          },
        });
      }

      await tx.workLog.updateMany({
        where: { id: { in: itemCalculations.map((i) => i.workLogId) } },
        data: { paymentStatus: WorkLogPaymentStatus.SALARY_CALCULATED },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'PAYROLL_CALCULATED',
        entityType: 'PAYROLL_RECORD',
        entityId: payroll.id,
        newValue: {
          employeeId: emp.id,
          totalApprovedHours: eligibleHours.toFixed(2),
          netSalary: netSalary.toFixed(2),
        },
        ipAddress: req.ip,
        tx,
      });

      return payroll;
    });

    res.status(201).json({
      payroll: {
        ...savedPayroll,
        periodStart,
        periodEnd,
        totalApprovedHours: savedPayroll.totalApprovedHours.toString(),
        grossSalary: savedPayroll.grossSalary.toString(),
        bonus: savedPayroll.bonus.toString(),
        deductions: savedPayroll.deductions.toString(),
        netSalary: savedPayroll.netSalary.toString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/payments/record
 * Atomic PostgreSQL transaction: records external settlement, locks work logs as PAID,
 * prevents duplicate payment via idempotency + unique constraints, generates A4 PDF receipt.
 */
router.post('/payments/record', upload.single('paymentProof'), async (req, res, next) => {
  try {
    const bodyNormalized = {
      ...req.body,
      externalConfirmed:
        req.body?.externalConfirmed === true || req.body?.externalConfirmed === 'true',
    };

    const parsed = recordPaymentSchema.safeParse(bodyNormalized);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed.' });
      return;
    }

    const {
      payrollId,
      idempotencyKey,
      paymentDate,
      paymentMethod,
      transactionReference,
      remarks,
    } = parsed.data;

    // Idempotent duplicate check
    const existingByKey = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { receipt: true },
    });
    if (existingByKey) {
      res.status(200).json({
        message: 'Payment already recorded for this idempotency key.',
        payment: existingByKey,
        receipt: existingByKey.receipt,
      });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const payroll = await tx.payrollRecord.findUnique({
        where: { id: payrollId },
        include: {
          employee: {
            include: {
              user: { select: { id: true, email: true } },
              reportingManager: { select: { fullName: true } },
              bankDetails: true,
            },
          },
          items: { include: { workLog: true } },
          payment: true,
        },
      });

      if (!payroll) {
        throw Object.assign(new Error('Payroll record not found.'), { statusCode: 404 });
      }
      if (payroll.payrollStatus === PayrollStatus.PAID || payroll.payment) {
        throw Object.assign(new Error('Payroll record has already been paid.'), { statusCode: 409 });
      }
      if (payroll.items.length === 0) {
        throw Object.assign(new Error('Payroll record contains no work logs.'), { statusCode: 400 });
      }

      for (const item of payroll.items) {
        if (
          item.workLog.approvalStatus !== WorkLogApprovalStatus.ADMIN_APPROVED ||
          item.workLog.paymentStatus === WorkLogPaymentStatus.PAID
        ) {
          throw Object.assign(
            new Error(`Work log ${item.workLogId} is not eligible (must be ADMIN_APPROVED & unpaid).`),
            { statusCode: 409 }
          );
        }
      }

      if (req.body?.paymentAmount !== undefined && req.body?.paymentAmount !== '') {
        const submittedPaise = toPaise(String(req.body.paymentAmount));
        if (submittedPaise !== toPaise(payroll.netSalary)) {
          throw Object.assign(
            new Error(
              `Payment amount must match net payable salary (₹${payroll.netSalary.toFixed(2)}).`
            ),
            { statusCode: 400 }
          );
        }
      }

      const payment = await tx.payment.create({
        data: {
          payrollId: payroll.id,
          employeeId: payroll.employeeId,
          idempotencyKey,
          amount: payroll.netSalary,
          paymentMethod,
          transactionReference,
          paymentDate: parseDateISO(paymentDate),
          paymentProof: serializeUploadedAttachment(req.file),
          paymentStatus: 'PAID',
          remarks: remarks || null,
          externalConfirmed: true,
          recordedBy: req.auth!.userId,
        },
      });

      const workLogIds = payroll.items.map((i) => i.workLogId);
      await tx.workLog.updateMany({
        where: { id: { in: workLogIds } },
        data: { paymentStatus: WorkLogPaymentStatus.PAID },
      });

      for (const id of workLogIds) {
        await tx.workLogHistory.create({
          data: {
            workLogId: id,
            action: 'MARKED_PAID',
            previousStatus: 'APPROVED',
            newStatus: 'APPROVED',
            newData: { paymentStatus: 'PAID', paymentId: payment.id, transactionReference },
            performedBy: req.auth!.userId,
          },
        });
      }

      await tx.payrollRecord.update({
        where: { id: payroll.id },
        data: { payrollStatus: PayrollStatus.PAID },
      });

      const receiptSeq = (await tx.paymentReceipt.count()) + 1;
      const receiptNumber = `LCAP-RCP-${paymentDate.slice(0, 7).replace('-', '')}-${String(receiptSeq).padStart(4, '0')}`;
      const verificationToken = generateRandomToken(16);

      const snapshot: ReceiptSnapshotData = {
        receiptNumber,
        verificationToken,
        paymentDate,
        salaryPeriod: `${formatDateISO(payroll.periodStart)} to ${formatDateISO(payroll.periodEnd)}`,
        employeeCode: payroll.employee.employeeCode,
        employeeName: payroll.employee.fullName,
        designation: payroll.employee.designation || 'Employee',
        department: payroll.employee.department || 'Technology',
        reportingManagerName: payroll.employee.reportingManager?.fullName || 'Assigned by Admin',
        maskedBankAccount: payroll.employee.bankDetails
          ? maskAccountNumber(payroll.employee.bankDetails.accountLast4)
          : 'Not On File',
        bankName: payroll.employee.bankDetails?.bankName || 'N/A',
        totalApprovedHours: payroll.totalApprovedHours.toFixed(2),
        hourlyRate: payroll.items[0].applicableHourlyRate.toFixed(2),
        grossSalary: payroll.grossSalary.toFixed(2),
        bonus: payroll.bonus.toFixed(2),
        deductions: payroll.deductions.toFixed(2),
        netSalary: payroll.netSalary.toFixed(2),
        paymentMethod,
        transactionReference,
        remarks: remarks || 'External salary payout settled cleanly.',
        authorisedBy: `LCAPTECH Admin (${req.auth!.email})`,
        generatedAtISO: new Date().toISOString(),
      };

      const receiptFilePath = await generateSalaryReceiptPDF(snapshot);

      const receipt = await tx.paymentReceipt.create({
        data: {
          paymentId: payment.id,
          receiptNumber,
          verificationToken,
          receiptSnapshot: snapshot as unknown as Prisma.InputJsonValue,
          receiptFilePath,
        },
      });

      await createNotification({
        userId: payroll.employee.user.id,
        notificationType: 'SALARY_PAYMENT_RECORDED',
        title: 'Salary Payment Recorded Successfully',
        message: `Salary Payment Recorded Successfully. Your salary of ₹${Number(payroll.netSalary).toLocaleString('en-IN')} for ${snapshot.salaryPeriod} has been marked as paid (Ref: ${transactionReference}). Your salary receipt (${receiptNumber}) is available for download.`,
        relatedRecordId: receipt.id,
        linkPath: '/employee/dashboard?tab=receipts',
        metadata: {
          amount: payroll.netSalary.toFixed(2),
          salaryPeriod: snapshot.salaryPeriod,
          paymentDate,
          transactionReference,
          paymentMethod,
          receiptId: receipt.id,
          receiptNumber,
        },
        emailTo: payroll.employee.user.email,
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'SALARY_PAYMENT_RECORDED',
        entityType: 'PAYMENT',
        entityId: payment.id,
        newValue: {
          employeeId: payroll.employeeId,
          amount: payroll.netSalary.toFixed(2),
          paymentMethod,
          transactionReference,
          receiptNumber,
        },
        ipAddress: req.ip,
        tx,
      });

      return { payment, receipt };
    });

    res.status(201).json({
      message: 'Payment Recorded Successfully. Salary receipt generated.',
      payment: {
        ...result.payment,
        amount: result.payment.amount.toString(),
        paymentDate: formatDateISO(result.payment.paymentDate),
      },
      receipt: result.receipt,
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
 * POST /api/admin/payments/mark-paid
 * Single atomic PostgreSQL transaction from Salary Calculation Studio:
 * locks eligible ADMIN_APPROVED unpaid work logs in [periodStart, periodEnd],
 * creates PayrollRecord (PAID) + PayrollItems + Payment + PaymentReceipt PDF + Notification + AuditLog.
 */
router.post('/payments/mark-paid', async (req, res, next) => {
  try {
    const bodyNormalized = {
      ...req.body,
      externalConfirmed:
        req.body?.externalConfirmed === true || req.body?.externalConfirmed === 'true',
    };

    const parsed = markSalaryPaidSchema.safeParse(bodyNormalized);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed.' });
      return;
    }

    const {
      employeeId,
      periodStart,
      periodEnd,
      bonus,
      deductions,
      idempotencyKey,
      paymentDate,
      paymentMethod,
      transactionReference,
      remarks,
      paymentAmount,
    } = parsed.data;

    const start = parseDateISO(periodStart);
    const end = parseDateISO(periodEnd);
    if (start > end) {
      res.status(400).json({ error: 'Period start cannot be after period end.' });
      return;
    }

    const existingByKey = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { receipt: true },
    });
    if (existingByKey) {
      res.status(200).json({
        message: 'Payment already recorded for this idempotency key.',
        payment: existingByKey,
        receipt: existingByKey.receipt,
      });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const emp = await tx.employeeProfile.findUnique({
        where: { id: employeeId },
        include: {
          user: { select: { id: true, email: true } },
          reportingManager: { select: { fullName: true } },
          bankDetails: true,
          salaryRates: { orderBy: { effectiveFrom: 'desc' } },
        clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
        },
      });
      if (!emp) {
        throw Object.assign(new Error('Employee not found.'), { statusCode: 404 });
      }

      const eligibleLogs = await tx.workLog.findMany({
        where: {
          employeeId: emp.id,
          workDate: { gte: start, lte: end },
          approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
          paymentStatus: WorkLogPaymentStatus.UNPAID,
          payrollItem: { is: null },
        },
        orderBy: { workDate: 'asc' },
      });

      if (eligibleLogs.length === 0) {
        throw Object.assign(
          new Error('No unpaid Admin-approved work logs found in this period to mark as paid.'),
          { statusCode: 409 }
        );
      }

      const itemCalculations: Array<{
        workLogId: string;
        approvedHours: Prisma.Decimal;
        applicableHourlyRate: Prisma.Decimal;
        calculatedAmount: Prisma.Decimal;
      }> = [];

      for (const log of eligibleLogs) {
        const rate = findApplicableRateForDate(emp.salaryRates, log.workDate);
        if (!rate) {
          throw Object.assign(
            new Error(
              `No hourly salary rate configured for ${emp.fullName} on ${formatDateISO(log.workDate)}.`
            ),
            { statusCode: 400 }
          );
        }
        itemCalculations.push({
          workLogId: log.id,
          approvedHours: log.hoursWorked,
          applicableHourlyRate: rate,
          calculatedAmount: multiplyHoursAndRate(log.hoursWorked, rate),
        });
      }

      const eligibleHours = sumDecimals(itemCalculations.map((i) => i.approvedHours));
      const grossSalary = sumDecimals(itemCalculations.map((i) => i.calculatedAmount));
      const bonusDec = new Prisma.Decimal(bonus.toFixed(2));
      const dedDec = new Prisma.Decimal(deductions.toFixed(2));
      const netPaise = toPaise(grossSalary) + toPaise(bonusDec) - toPaise(dedDec);

      if (netPaise <= 0n) {
        throw Object.assign(new Error('Final payable salary must be greater than zero.'), {
          statusCode: 400,
        });
      }

      const netSalary = fromPaise(netPaise);

      if (paymentAmount !== undefined && String(paymentAmount).trim() !== '') {
        const submittedPaise = toPaise(String(paymentAmount));
        if (submittedPaise !== netPaise) {
          throw Object.assign(
            new Error(
              `Payment amount must match final payable salary (₹${netSalary.toFixed(2)}).`
            ),
            { statusCode: 400 }
          );
        }
      }

      const payroll = await tx.payrollRecord.create({
        data: {
          employeeId: emp.id,
          periodStart: start,
          periodEnd: end,
          totalApprovedHours: eligibleHours,
          grossSalary,
          bonus: bonusDec,
          deductions: dedDec,
          netSalary,
          payrollStatus: PayrollStatus.PAID,
          createdBy: req.auth!.userId,
        },
      });

      for (const item of itemCalculations) {
        await tx.payrollItem.create({
          data: {
            payrollId: payroll.id,
            workLogId: item.workLogId,
            approvedHours: item.approvedHours,
            applicableHourlyRate: item.applicableHourlyRate,
            calculatedAmount: item.calculatedAmount,
          },
        });
      }

      const payment = await tx.payment.create({
        data: {
          payrollId: payroll.id,
          employeeId: emp.id,
          idempotencyKey,
          amount: netSalary,
          paymentMethod,
          transactionReference,
          paymentDate: parseDateISO(paymentDate),
          paymentProof: null,
          paymentStatus: 'PAID',
          remarks: remarks || null,
          externalConfirmed: true,
          recordedBy: req.auth!.userId,
        },
      });

      const workLogIds = itemCalculations.map((i) => i.workLogId);
      await tx.workLog.updateMany({
        where: { id: { in: workLogIds } },
        data: { paymentStatus: WorkLogPaymentStatus.PAID },
      });

      for (const id of workLogIds) {
        await tx.workLogHistory.create({
          data: {
            workLogId: id,
            action: 'MARKED_PAID',
            previousStatus: 'APPROVED',
            newStatus: 'APPROVED',
            newData: { paymentStatus: 'PAID', paymentId: payment.id, transactionReference },
            performedBy: req.auth!.userId,
          },
        });
      }

      const receiptSeq = (await tx.paymentReceipt.count()) + 1;
      const receiptNumber = `LCAP-RCP-${paymentDate.slice(0, 7).replace('-', '')}-${String(receiptSeq).padStart(4, '0')}`;
      const verificationToken = generateRandomToken(16);

      const snapshot: ReceiptSnapshotData = {
        receiptNumber,
        verificationToken,
        paymentDate,
        salaryPeriod: `${periodStart} to ${periodEnd}`,
        employeeCode: emp.employeeCode,
        employeeName: emp.fullName,
        designation: emp.designation || 'Employee',
        department: emp.department || 'Technology',
        reportingManagerName: emp.reportingManager?.fullName || 'Assigned by Admin',
        maskedBankAccount: emp.bankDetails
          ? maskAccountNumber(emp.bankDetails.accountLast4)
          : 'Not On File',
        bankName: emp.bankDetails?.bankName || 'N/A',
        totalApprovedHours: eligibleHours.toFixed(2),
        hourlyRate: itemCalculations[0].applicableHourlyRate.toFixed(2),
        grossSalary: grossSalary.toFixed(2),
        bonus: bonusDec.toFixed(2),
        deductions: dedDec.toFixed(2),
        netSalary: netSalary.toFixed(2),
        paymentMethod,
        transactionReference,
        remarks: remarks || 'External salary payout settled cleanly.',
        authorisedBy: `LCAPTECH Admin (${req.auth!.email})`,
        generatedAtISO: new Date().toISOString(),
      };

      const receiptFilePath = await generateSalaryReceiptPDF(snapshot);

      const receipt = await tx.paymentReceipt.create({
        data: {
          paymentId: payment.id,
          receiptNumber,
          verificationToken,
          receiptSnapshot: snapshot as unknown as Prisma.InputJsonValue,
          receiptFilePath,
        },
      });

      await createNotification({
        userId: emp.user.id,
        notificationType: 'SALARY_PAYMENT_RECORDED',
        title: 'Salary Payment Recorded Successfully',
        message: `Salary Payment Recorded Successfully. Your salary of ₹${Number(netSalary).toLocaleString('en-IN')} for ${snapshot.salaryPeriod} has been marked as paid (Ref: ${transactionReference}). Your salary receipt (${receiptNumber}) is available for download.`,
        relatedRecordId: receipt.id,
        linkPath: '/employee/dashboard?tab=receipts',
        metadata: {
          amount: netSalary.toFixed(2),
          salaryPeriod: snapshot.salaryPeriod,
          paymentDate,
          transactionReference,
          paymentMethod,
          receiptId: receipt.id,
          receiptNumber,
        },
        emailTo: emp.user.email,
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'SALARY_PAYMENT_RECORDED',
        entityType: 'PAYMENT',
        entityId: payment.id,
        newValue: {
          employeeId: emp.id,
          amount: netSalary.toFixed(2),
          paymentMethod,
          transactionReference,
          receiptNumber,
        },
        ipAddress: req.ip,
        tx,
      });

      return { payment, receipt };
    });

    res.status(201).json({
      message: 'Salary marked as paid. PDF receipt generated and employee notified.',
      payment: {
        ...result.payment,
        amount: result.payment.amount.toString(),
        paymentDate: formatDateISO(result.payment.paymentDate),
      },
      receipt: result.receipt,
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
 * POST /api/admin/payments/:id/retry-receipt
 * Safely regenerates a PDF receipt for an existing payment without creating a duplicate payment.
 */
router.post('/payments/:id/retry-receipt', async (req, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: String(req.params.id) },
      include: {
        payroll: { include: { items: true } },
        employee: {
          include: {
            reportingManager: { select: { fullName: true } },
            bankDetails: true,
          },
        },
        receipt: true,
      },
    });
    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    const paymentDateISO = formatDateISO(payment.paymentDate);
    const existingSnap = payment.receipt?.receiptSnapshot as ReceiptSnapshotData | undefined;
    const receiptNumber =
      payment.receipt?.receiptNumber ||
      `LCAP-RCP-${paymentDateISO.slice(0, 7).replace('-', '')}-${String((await prisma.paymentReceipt.count()) + 1).padStart(4, '0')}`;
    const verificationToken = payment.receipt?.verificationToken || generateRandomToken(16);

    const snapshot: ReceiptSnapshotData = existingSnap || {
      receiptNumber,
      verificationToken,
      paymentDate: paymentDateISO,
      salaryPeriod: `${formatDateISO(payment.payroll.periodStart)} to ${formatDateISO(payment.payroll.periodEnd)}`,
      employeeCode: payment.employee.employeeCode,
      employeeName: payment.employee.fullName,
      designation: payment.employee.designation || 'Employee',
      department: payment.employee.department || 'Technology',
      reportingManagerName: payment.employee.reportingManager?.fullName || 'Assigned by Admin',
      maskedBankAccount: payment.employee.bankDetails
        ? maskAccountNumber(payment.employee.bankDetails.accountLast4)
        : 'Not On File',
      bankName: payment.employee.bankDetails?.bankName || 'N/A',
      totalApprovedHours: payment.payroll.totalApprovedHours.toFixed(2),
      hourlyRate: payment.payroll.items[0]?.applicableHourlyRate?.toFixed(2) || '0.00',
      grossSalary: payment.payroll.grossSalary.toFixed(2),
      bonus: payment.payroll.bonus.toFixed(2),
      deductions: payment.payroll.deductions.toFixed(2),
      netSalary: payment.payroll.netSalary.toFixed(2),
      paymentMethod: payment.paymentMethod,
      transactionReference: payment.transactionReference,
      remarks: payment.remarks || 'External salary payout settled cleanly.',
      authorisedBy: `LCAPTECH Admin (${req.auth!.email})`,
      generatedAtISO: new Date().toISOString(),
    };

    const receiptFilePath = await generateSalaryReceiptPDF(snapshot);
    const receipt = payment.receipt
      ? await prisma.paymentReceipt.update({
          where: { id: payment.receipt.id },
          data: { receiptFilePath },
        })
      : await prisma.paymentReceipt.create({
          data: {
            paymentId: payment.id,
            receiptNumber,
            verificationToken,
            receiptSnapshot: snapshot as unknown as Prisma.InputJsonValue,
            receiptFilePath,
          },
        });

    res.json({ message: 'Salary receipt PDF regenerated successfully.', receipt });
  } catch (err) {
    next(err);
  }
});

/**
 * RECEIPTS & DOWNLOADS
 */
router.get('/receipts', async (req, res, next) => {
  try {
    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const managerId = typeof req.query.managerId === 'string' ? req.query.managerId : undefined;
    const period = typeof req.query.period === 'string' ? req.query.period : undefined;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;

    let dateFilter: { gte: Date; lte: Date } | undefined;
    if ((period && period !== 'all') || month || (from && to)) {
      const range = resolveDateRange({ period, from, to, month });
      dateFilter = { gte: range.start, lte: range.end };
    }

    const receipts = await prisma.paymentReceipt.findMany({
      where: {
        payment: {
          ...(employeeId ? { employeeId } : {}),
          ...(managerId ? { employee: { reportingManagerId: managerId } } : {}),
          ...(dateFilter ? { paymentDate: dateFilter } : {}),
        },
      },
      include: {
        payment: {
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                fullName: true,
                reportingManager: { select: { id: true, fullName: true } },
              },
            },
            payroll: {
              select: { periodStart: true, periodEnd: true, totalApprovedHours: true },
            },
          },
        },
      },
      orderBy: { generatedAt: 'desc' },
    });

    res.json({ receipts });
  } catch (err) {
    next(err);
  }
});

router.get('/receipts/:id/pdf', async (req, res, next) => {
  try {
    const receipt = await prisma.paymentReceipt.findUnique({ where: { id: req.params.id } });
    if (!receipt) {
      res.status(404).json({ error: 'Receipt PDF not found.' });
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
        res.status(404).json({ error: 'Receipt PDF not found.' });
        return;
      }
      const { generateSalaryReceiptPDFBuffer } = await import('../services/pdfReceipt.js');
      const pdfBuffer = await generateSalaryReceiptPDFBuffer(receipt.receiptSnapshot as any);
      res.send(pdfBuffer);
      return;
    }

    fs.createReadStream(receipt.receiptFilePath).pipe(res);
  } catch (err) {
    next(err);
  }
});

/**
 * REPORTS, AUDIT LOGS & SYSTEM SETTINGS
 */
async function buildAdminReportsData(query: Record<string, unknown>) {
  const from = typeof query.from === 'string' && query.from ? query.from : undefined;
  const to = typeof query.to === 'string' && query.to ? query.to : undefined;
  const month = typeof query.month === 'string' && query.month ? query.month : undefined;
  const period = typeof query.period === 'string' && query.period ? query.period : 'month';
  const employeeIdFilter =
    typeof query.employeeId === 'string' && query.employeeId ? query.employeeId : undefined;
  const managerIdFilter =
    typeof query.managerId === 'string' && query.managerId ? query.managerId : undefined;

  const { start, end } = resolveDateRange({
    period: from && to ? undefined : month ? undefined : period,
    from,
    to,
    month,
  });

  const [allEmployees, allManagers] = await Promise.all([
    prisma.employeeProfile.findMany({
      where: { user: { deletedAt: null } },
      include: {
        user: { select: { accountStatus: true, email: true } },
        reportingManager: { select: { id: true, fullName: true } },
        salaryRates: { orderBy: { effectiveFrom: 'desc' } },
        clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
      },
      orderBy: { fullName: 'asc' },
    }),
    prisma.managerProfile.findMany({
      where: { user: { deletedAt: null } },
      include: {
        user: { select: { accountStatus: true, email: true } },
        _count: {
          select: {
            assignedEmployees: { where: { user: { deletedAt: null } } },
          },
        },
      },
      orderBy: { fullName: 'asc' },
    }),
  ]);

  // Filtered employees for work/salary analytics when employeeId or managerId is specified
  const scopedEmployees = allEmployees.filter((e) => {
    if (employeeIdFilter && e.id !== employeeIdFilter) return false;
    if (managerIdFilter && e.reportingManagerId !== managerIdFilter) return false;
    return true;
  });
  const scopedEmployeeIds = new Set(scopedEmployees.map((e) => e.id));

  const workLogWhere: Prisma.WorkLogWhereInput = {
    workDate: { gte: start, lte: end },
    approvalStatus: { not: WorkLogApprovalStatus.DRAFT },
    employee: { user: { deletedAt: null } },
    ...(employeeIdFilter ? { employeeId: employeeIdFilter } : {}),
    ...(managerIdFilter
      ? {
          OR: [
            { reportingManagerId: managerIdFilter },
            { employee: { reportingManagerId: managerIdFilter } },
          ],
        }
      : {}),
  };

  const [workLogs, paymentsInRange, pendingPayrolls, leaveRequestsInRange] = await Promise.all([
    prisma.workLog.findMany({
      where: workLogWhere,
      include: {
        employee: {
          include: {
            reportingManager: { select: { id: true, fullName: true } },
            salaryRates: { orderBy: { effectiveFrom: 'desc' } },
        clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
          },
        },
        reportingManager: { select: { id: true, fullName: true } },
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
    prisma.payment.findMany({
      where: {
        paymentDate: { gte: start, lte: end },
        employee: { user: { deletedAt: null } },
        ...(employeeIdFilter ? { employeeId: employeeIdFilter } : {}),
        ...(managerIdFilter ? { employee: { reportingManagerId: managerIdFilter } } : {}),
      },
      include: {
        employee: { select: { employeeCode: true, fullName: true } },
        payroll: { select: { periodStart: true, periodEnd: true, totalApprovedHours: true } },
      },
      orderBy: { paymentDate: 'desc' },
    }),
    prisma.payrollRecord.findMany({
      where: {
        payrollStatus: { in: [PayrollStatus.CALCULATED, PayrollStatus.PAYMENT_PENDING] },
        employee: { user: { deletedAt: null } },
        ...(employeeIdFilter ? { employeeId: employeeIdFilter } : {}),
        ...(managerIdFilter ? { employee: { reportingManagerId: managerIdFilter } } : {}),
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        fromDate: { lte: end },
        toDate: { gte: start },
        employee: { user: { deletedAt: null } },
        ...(employeeIdFilter ? { employeeId: employeeIdFilter } : {}),
        ...(managerIdFilter ? { reportingManagerId: managerIdFilter } : {}),
      },
    }),
  ]);

  // 1. Employee Analytics (organization-wide non-deleted counts)
  const activeEmployees = allEmployees.filter(
    (e) => e.user.accountStatus === AccountStatus.ACTIVE
  ).length;
  const pendingEmployees = allEmployees.filter(
    (e) =>
      e.user.accountStatus === AccountStatus.PENDING_VERIFICATION ||
      e.user.accountStatus === AccountStatus.PENDING_ADMIN_ACTIVATION
  ).length;
  const inactiveEmployees = allEmployees.filter(
    (e) =>
      e.user.accountStatus === AccountStatus.INACTIVE ||
      e.user.accountStatus === AccountStatus.SUSPENDED ||
      e.user.accountStatus === AccountStatus.REJECTED ||
      e.user.accountStatus === AccountStatus.ARCHIVED
  ).length;
  const kycVerifiedEmployees = allEmployees.filter(
    (e) => e.profileCompletionStatus === ProfileCompletionStatus.VERIFIED
  ).length;

  const managerAssignments = allManagers.map((m) => ({
    managerId: m.id,
    managerCode: m.managerCode,
    managerName: m.fullName,
    department: m.department || 'Technology',
    accountStatus: m.user.accountStatus,
    assignedEmployeesCount: m._count.assignedEmployees,
  }));

  // 2. Working Hours Analytics (no drafts, no double-counting)
  const totalSubmittedHours = sumDecimals(workLogs.map((l) => l.hoursWorked));
  const managerApprovedHours = sumDecimals(
    workLogs
      .filter(
        (l) =>
          l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
          l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
          l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
      )
      .map((l) => l.hoursWorked)
  );
  const adminApprovedHours = sumDecimals(
    workLogs
      .filter((l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED)
      .map((l) => l.hoursWorked)
  );
  const pendingManagerLogsList = workLogs.filter(
    (l) =>
      l.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL ||
      l.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION
  );
  const pendingManagerApprovalHours = sumDecimals(
    pendingManagerLogsList.map((l) => l.hoursWorked)
  );
  const pendingAdminLogsList = workLogs.filter(
    (l) =>
      l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
      l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL
  );
  const pendingAdminApprovalHours = sumDecimals(
    pendingAdminLogsList.map((l) => l.hoursWorked)
  );
  const rejectedHours = sumDecimals(
    workLogs
      .filter(
        (l) =>
          l.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
          l.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED
      )
      .map((l) => l.hoursWorked)
  );
  const workingDaysSet = new Set(
    workLogs
      .filter(
        (l) =>
          l.approvalStatus !== WorkLogApprovalStatus.MANAGER_REJECTED &&
          l.approvalStatus !== WorkLogApprovalStatus.ADMIN_REJECTED
      )
      .map((l) => formatDateISO(l.workDate))
  );

  // 3. Salary & Payment Analytics (paise-accurate, historical-rate safe)
  const computeLogAmount = (l: (typeof workLogs)[number]): Prisma.Decimal => {
    if (l.approvalStatus !== WorkLogApprovalStatus.ADMIN_APPROVED) {
      return new Prisma.Decimal(0);
    }
    if (l.payrollItem) return l.payrollItem.calculatedAmount;
    const rate = findApplicableRateForDate(l.employee.salaryRates, l.workDate);
    return rate ? multiplyHoursAndRate(l.hoursWorked, rate) : new Prisma.Decimal(0);
  };
  const isLogPaid = (l: (typeof workLogs)[number]): boolean =>
    l.paymentStatus === WorkLogPaymentStatus.PAID ||
    l.payrollItem?.payroll?.payrollStatus === PayrollStatus.PAID;

  let totalEarnedPaise = 0n;
  let totalPaidPaise = 0n;

  const monthlyMap = new Map<
    string,
    {
      month: string;
      submittedHours: number;
      approvedHours: number;
      pendingHours: number;
      earnedPaise: bigint;
      paidPaise: bigint;
    }
  >();

  const empMap = new Map<
    string,
    {
      employeeId: string;
      employeeCode: string;
      fullName: string;
      managerName: string;
      workingDays: Set<string>;
      submittedHours: Prisma.Decimal;
      managerApprovedHours: Prisma.Decimal;
      adminApprovedHours: Prisma.Decimal;
      pendingHours: Prisma.Decimal;
      rejectedHours: Prisma.Decimal;
      hourlyRate: string | null;
      earnedPaise: bigint;
      paidPaise: bigint;
    }
  >();

  for (const emp of scopedEmployees) {
    empMap.set(emp.id, {
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      managerName: emp.reportingManager?.fullName || 'Unassigned',
      workingDays: new Set<string>(),
      submittedHours: new Prisma.Decimal(0),
      managerApprovedHours: new Prisma.Decimal(0),
      adminApprovedHours: new Prisma.Decimal(0),
      pendingHours: new Prisma.Decimal(0),
      rejectedHours: new Prisma.Decimal(0),
      hourlyRate: emp.salaryRates[0]?.hourlyRate?.toFixed(2) || null,
      earnedPaise: 0n,
      paidPaise: 0n,
    });
  }

  const payrollAllocations = new Map<
    string,
    {
      inRangePaise: bigint;
      grossPaise: bigint;
      netAdjPaise: bigint;
      isPaid: boolean;
      employeeId: string;
      monthKey: string;
    }
  >();

  for (const l of workLogs) {
    const mKey = formatDateISO(l.workDate).slice(0, 7);
    const mEntry = monthlyMap.get(mKey) ?? {
      month: mKey,
      submittedHours: 0,
      approvedHours: 0,
      pendingHours: 0,
      earnedPaise: 0n,
      paidPaise: 0n,
    };
    mEntry.submittedHours = Number((mEntry.submittedHours + Number(l.hoursWorked)).toFixed(2));

    const isAdminApproved = l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED;
    const isMgrOrAdminApproved =
      isAdminApproved ||
      l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
      l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL;
    const isRejected =
      l.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
      l.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED;
    const isPending = !isAdminApproved && !isRejected;

    if (isAdminApproved) {
      mEntry.approvedHours = Number((mEntry.approvedHours + Number(l.hoursWorked)).toFixed(2));
    } else if (isPending) {
      mEntry.pendingHours = Number((mEntry.pendingHours + Number(l.hoursWorked)).toFixed(2));
    }

    const amt = computeLogAmount(l);
    const amtPaise = toPaise(amt);
    const paid = isAdminApproved && isLogPaid(l);

    if (isAdminApproved) {
      totalEarnedPaise += amtPaise;
      mEntry.earnedPaise += amtPaise;
      if (paid) {
        totalPaidPaise += amtPaise;
        mEntry.paidPaise += amtPaise;
      }

      const pr = l.payrollItem?.payroll;
      if (pr && l.payrollItem) {
        const cur = payrollAllocations.get(pr.id) ?? {
          inRangePaise: 0n,
          grossPaise: toPaise(pr.grossSalary),
          netAdjPaise: toPaise(pr.bonus) - toPaise(pr.deductions),
          isPaid: pr.payrollStatus === PayrollStatus.PAID,
          employeeId: l.employeeId,
          monthKey: mKey,
        };
        cur.inRangePaise += toPaise(l.payrollItem.calculatedAmount);
        payrollAllocations.set(pr.id, cur);
      }
    }
    monthlyMap.set(mKey, mEntry);

    if (scopedEmployeeIds.has(l.employeeId)) {
      const eEntry = empMap.get(l.employeeId)!;
      eEntry.submittedHours = eEntry.submittedHours.add(l.hoursWorked);
      if (!isRejected) eEntry.workingDays.add(formatDateISO(l.workDate));
      if (isMgrOrAdminApproved) eEntry.managerApprovedHours = eEntry.managerApprovedHours.add(l.hoursWorked);
      if (isAdminApproved) {
        eEntry.adminApprovedHours = eEntry.adminApprovedHours.add(l.hoursWorked);
        eEntry.earnedPaise += amtPaise;
        if (paid) eEntry.paidPaise += amtPaise;
      }
      if (isPending) eEntry.pendingHours = eEntry.pendingHours.add(l.hoursWorked);
      if (isRejected) eEntry.rejectedHours = eEntry.rejectedHours.add(l.hoursWorked);
    }
  }

  for (const alloc of payrollAllocations.values()) {
    if (alloc.netAdjPaise === 0n || alloc.grossPaise <= 0n) continue;
    const adjShare =
      alloc.inRangePaise >= alloc.grossPaise
        ? alloc.netAdjPaise
        : (alloc.netAdjPaise * alloc.inRangePaise) / alloc.grossPaise;
    totalEarnedPaise += adjShare;
    if (alloc.isPaid) totalPaidPaise += adjShare;

    const mEntry = monthlyMap.get(alloc.monthKey);
    if (mEntry) {
      mEntry.earnedPaise += adjShare;
      if (alloc.isPaid) mEntry.paidPaise += adjShare;
    }
    const eEntry = empMap.get(alloc.employeeId);
    if (eEntry) {
      eEntry.earnedPaise += adjShare;
      if (alloc.isPaid) eEntry.paidPaise += adjShare;
    }
  }

  const totalPendingPaise = totalEarnedPaise > totalPaidPaise ? totalEarnedPaise - totalPaidPaise : 0n;

  const employeeWise = Array.from(empMap.values())
    .map((e) => {
      const earned = fromPaise(e.earnedPaise > 0n ? e.earnedPaise : 0n);
      const paid = fromPaise(e.paidPaise > 0n ? e.paidPaise : 0n);
      const pending = fromPaise(e.earnedPaise > e.paidPaise ? e.earnedPaise - e.paidPaise : 0n);
      return {
        employeeId: e.employeeId,
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        managerName: e.managerName,
        workingDays: e.workingDays.size,
        submittedHours: Number(e.submittedHours.toFixed(2)),
        managerApprovedHours: Number(e.managerApprovedHours.toFixed(2)),
        adminApprovedHours: Number(e.adminApprovedHours.toFixed(2)),
        pendingHours: Number(e.pendingHours.toFixed(2)),
        rejectedHours: Number(e.rejectedHours.toFixed(2)),
        hourlyRate: e.hourlyRate,
        salaryEarned: Number(earned.toFixed(2)),
        salaryPaid: Number(paid.toFixed(2)),
        pendingSalary: Number(pending.toFixed(2)),
      };
    })
    .filter((e) => e.submittedHours > 0 || e.salaryEarned > 0 || Boolean(employeeIdFilter));

  const monthlyTrend = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      month: m.month,
      submittedHours: m.submittedHours,
      approvedHours: m.approvedHours,
      pendingHours: m.pendingHours,
      salaryEarned: Number(fromPaise(m.earnedPaise > 0n ? m.earnedPaise : 0n).toFixed(2)),
      salaryPaid: Number(fromPaise(m.paidPaise > 0n ? m.paidPaise : 0n).toFixed(2)),
      salaryPending: Number(
        fromPaise(m.earnedPaise > m.paidPaise ? m.earnedPaise - m.paidPaise : 0n).toFixed(2)
      ),
    }));

  const managerActivity = allManagers
    .filter((m) => !managerIdFilter || m.id === managerIdFilter)
    .map((m) => {
      const mLogs = workLogs.filter(
        (l) => l.reportingManagerId === m.id || l.employee.reportingManagerId === m.id
      );
      const approved = mLogs.filter(
        (l) =>
          l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
          l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
          l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
      );
      const pending = mLogs.filter(
        (l) =>
          l.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL ||
          l.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION
      );
      const rejected = mLogs.filter(
        (l) =>
          l.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
          l.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED
      );
      return {
        managerId: m.id,
        managerName: m.fullName,
        assignedEmployees: m._count.assignedEmployees,
        approvedLogs: approved.length,
        approvedHours: Number(sumDecimals(approved.map((l) => l.hoursWorked)).toFixed(2)),
        pendingLogs: pending.length,
        pendingHours: Number(sumDecimals(pending.map((l) => l.hoursWorked)).toFixed(2)),
        rejectedLogs: rejected.length,
      };
    });

  const pendingEmployeesPayCount = employeeWise.filter((e) => e.pendingSalary > 0).length;

  return {
    period: { from: formatDateISO(start), to: formatDateISO(end) },
    employeeAnalytics: {
      totalEmployees: allEmployees.length,
      activeEmployees,
      inactiveEmployees,
      pendingEmployees,
      kycVerifiedEmployees,
      totalManagers: allManagers.length,
      activeManagers: allManagers.filter((m) => m.user.accountStatus === AccountStatus.ACTIVE).length,
      managerAssignments,
    },
    hoursAnalytics: {
      totalSubmittedHours: totalSubmittedHours.toFixed(2),
      managerApprovedHours: managerApprovedHours.toFixed(2),
      adminApprovedHours: adminApprovedHours.toFixed(2),
      pendingManagerApprovalHours: pendingManagerApprovalHours.toFixed(2),
      pendingAdminApprovalHours: pendingAdminApprovalHours.toFixed(2),
      pendingManagerLogsCount: pendingManagerLogsList.length,
      pendingAdminLogsCount: pendingAdminLogsList.length,
      rejectedHours: rejectedHours.toFixed(2),
      totalWorkingDays: workingDaysSet.size,
    },
    salaryAnalytics: {
      totalSalaryEarned: fromPaise(totalEarnedPaise > 0n ? totalEarnedPaise : 0n).toFixed(2),
      totalSalaryPaid: fromPaise(totalPaidPaise > 0n ? totalPaidPaise : 0n).toFixed(2),
      totalPendingSalary: fromPaise(totalPendingPaise).toFixed(2),
      completedPaymentsCount: paymentsInRange.length,
      pendingPaymentsCount: Math.max(pendingPayrolls.length, pendingEmployeesPayCount),
    },
    leaveAnalytics: {
      totalLeaveRequests: leaveRequestsInRange.length,
      approvedLeaveDays: Number(
        leaveRequestsInRange
          .filter((r) => r.status === LeaveRequestStatus.APPROVED)
          .reduce((acc, r) => acc + Number(r.totalDays), 0)
          .toFixed(2)
      ),
      pendingLeaveDays: Number(
        leaveRequestsInRange
          .filter((r) => r.status === LeaveRequestStatus.PENDING_MANAGER_APPROVAL)
          .reduce((acc, r) => acc + Number(r.totalDays), 0)
          .toFixed(2)
      ),
      rejectedLeaveRequests: leaveRequestsInRange.filter(
        (r) => r.status === LeaveRequestStatus.REJECTED
      ).length,
      paidLeaveDays: Number(
        leaveRequestsInRange
          .filter((r) => r.status === LeaveRequestStatus.APPROVED && r.leaveType === LeaveType.PAID)
          .reduce((acc, r) => acc + Number(r.totalDays), 0)
          .toFixed(2)
      ),
      unpaidLeaveDays: Number(
        leaveRequestsInRange
          .filter((r) => r.status === LeaveRequestStatus.APPROVED && r.leaveType === LeaveType.UNPAID)
          .reduce((acc, r) => acc + Number(r.totalDays), 0)
          .toFixed(2)
      ),
    },
    charts: {
      monthlyTrend,
      hoursBreakdown: [
        { label: 'Admin Approved', hours: Number(adminApprovedHours.toFixed(2)) },
        { label: 'Pending Manager', hours: Number(pendingManagerApprovalHours.toFixed(2)) },
        { label: 'Pending Admin', hours: Number(pendingAdminApprovalHours.toFixed(2)) },
        { label: 'Rejected', hours: Number(rejectedHours.toFixed(2)) },
      ],
      salaryComparison: [
        {
          label: 'Paid Salary',
          amount: Number(fromPaise(totalPaidPaise > 0n ? totalPaidPaise : 0n).toFixed(2)),
        },
        { label: 'Pending Salary', amount: Number(fromPaise(totalPendingPaise).toFixed(2)) },
      ],
      employeeWise,
      managerActivity,
    },
    workReport: workLogs.map((w) => {
      const amt = computeLogAmount(w);
      const rate =
        w.payrollItem?.applicableHourlyRate ??
        findApplicableRateForDate(w.employee.salaryRates, w.workDate);
      return {
        date: formatDateISO(w.workDate),
        employeeCode: w.employee.employeeCode,
        employeeName: w.employee.fullName,
        managerName: w.reportingManager?.fullName || w.employee.reportingManager?.fullName || 'Unassigned',
        hoursWorked: w.hoursWorked.toString(),
        hourlyRate: rate ? rate.toFixed(2) : '0.00',
        calculatedAmount: amt.toFixed(2),
        approvalStatus: w.approvalStatus,
        paymentStatus: w.paymentStatus,
        project: w.projectName || '-',
      };
    }),
    payrollReport: employeeWise.map((e) => ({
      employeeCode: e.employeeCode,
      employeeName: e.fullName,
      reportingManager: e.managerName,
      workingDays: e.workingDays,
      adminApprovedHours: e.adminApprovedHours.toFixed(2),
      hourlyRate: e.hourlyRate || '0.00',
      salaryEarned: e.salaryEarned.toFixed(2),
      salaryPaid: e.salaryPaid.toFixed(2),
      pendingSalary: e.pendingSalary.toFixed(2),
    })),
    paymentsReport: paymentsInRange.map((p) => ({
      paymentDate: formatDateISO(p.paymentDate),
      employeeCode: p.employee.employeeCode,
      employeeName: p.employee.fullName,
      amount: p.amount.toFixed(2),
      method: p.paymentMethod,
      utr: p.transactionReference,
      period: p.payroll
        ? `${formatDateISO(p.payroll.periodStart)} to ${formatDateISO(p.payroll.periodEnd)}`
        : '-',
    })),
    directoryStats: {
      employees: allEmployees.length,
      activeEmployees,
      inactiveEmployees,
      pendingEmployees,
      kycVerifiedEmployees,
      managers: allManagers.length,
      activeManagers: allManagers.filter((m) => m.user.accountStatus === AccountStatus.ACTIVE).length,
    },
  };
}

/**
 * GET /api/admin/reports
 * Supports period (month | prev_month | all | custom), month (YYYY-MM), from/to, employeeId, managerId.
 */
router.get('/reports', async (req, res, next) => {
  try {
    const data = await buildAdminReportsData(req.query as Record<string, unknown>);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/reports/pdf
 * Exports the filtered Reports & Analytics summary as a clean A4 PDF.
 */
router.get('/reports/pdf', async (req, res, next) => {
  try {
    const data = await buildAdminReportsData(req.query as Record<string, unknown>);
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => {
      const pdfBuf = Buffer.concat(chunks);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="lcaptech-analytics-${data.period.from}-to-${data.period.to}.pdf"`
      );
      res.send(pdfBuf);
    });

    doc.fontSize(16).fillColor('#0F172A').text('LCAPTECH — Enterprise Reports & Analytics');
    doc
      .fontSize(9)
      .fillColor('#64748B')
      .text(`Period: ${data.period.from} to ${data.period.to} (Asia/Kolkata)`);
    doc.moveDown(0.8);

    doc.fontSize(11).fillColor('#1D4ED8').text('1. Employee Analytics');
    doc
      .fontSize(9)
      .fillColor('#0F172A')
      .text(
        `Total: ${data.employeeAnalytics.totalEmployees} | Active: ${data.employeeAnalytics.activeEmployees} | Inactive: ${data.employeeAnalytics.inactiveEmployees} | Pending: ${data.employeeAnalytics.pendingEmployees} | KYC Verified: ${data.employeeAnalytics.kycVerifiedEmployees} | Managers: ${data.employeeAnalytics.totalManagers}`
      );
    doc.moveDown(0.6);

    doc.fontSize(11).fillColor('#1D4ED8').text('2. Working Hours Analytics');
    doc
      .fontSize(9)
      .fillColor('#0F172A')
      .text(
        `Working Days: ${data.hoursAnalytics.totalWorkingDays} | Submitted: ${data.hoursAnalytics.totalSubmittedHours}h | Mgr Approved: ${data.hoursAnalytics.managerApprovedHours}h | Admin Approved: ${data.hoursAnalytics.adminApprovedHours}h | Pending Mgr: ${data.hoursAnalytics.pendingManagerApprovalHours}h | Pending Admin: ${data.hoursAnalytics.pendingAdminApprovalHours}h | Rejected: ${data.hoursAnalytics.rejectedHours}h`
      );
    doc.moveDown(0.6);

    doc.fontSize(11).fillColor('#1D4ED8').text('3. Salary & Payment Analytics (INR)');
    doc
      .fontSize(9)
      .fillColor('#0F172A')
      .text(
        `Total Earned: INR ${data.salaryAnalytics.totalSalaryEarned} | Total Paid: INR ${data.salaryAnalytics.totalSalaryPaid} | Pending Balance: INR ${data.salaryAnalytics.totalPendingSalary} | Completed Payments: ${data.salaryAnalytics.completedPaymentsCount}`
      );
    doc.moveDown(0.8);

    doc.fontSize(11).fillColor('#1D4ED8').text('4. Employee-Wise Breakdown');
    doc.moveDown(0.3);
    if (data.charts.employeeWise.length === 0) {
      doc.fontSize(9).fillColor('#64748B').text('No employee work or salary records in this period.');
    } else {
      for (const e of data.charts.employeeWise.slice(0, 40)) {
        doc
          .fontSize(8.5)
          .fillColor('#0F172A')
          .text(
            `${e.employeeCode} ${e.fullName} (Mgr: ${e.managerName}) — Days: ${e.workingDays} | Admin Appr: ${e.adminApprovedHours.toFixed(2)}h | Earned: INR ${e.salaryEarned.toFixed(2)} | Paid: INR ${e.salaryPaid.toFixed(2)} | Pending: INR ${e.pendingSalary.toFixed(2)}`
          );
      }
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    res.json({ auditLogs: logs });
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (req, res, next) => {
  try {
    const payload = await getAdminSettingsPayload(req.auth?.sessionId);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const rawUpdates = Array.isArray(req.body?.settings) ? req.body.settings : [];
    const validated: Array<{ key: string; value: string }> = [];
    for (const item of rawUpdates) {
      if (item?.key && item?.value !== undefined) {
        validated.push(validateSettingPair(String(item.key), item.value));
      }
    }

    if (validated.length === 0) {
      res.status(400).json({ error: 'No valid settings were provided.' });
      return;
    }

    const existingRows = await prisma.systemSetting.findMany({
      where: { key: { in: validated.map((v) => v.key) } },
    });
    const existingMap = new Map(existingRows.map((r) => [r.key, r.value]));

    const changedPairs = validated.filter((v) => existingMap.get(v.key) !== v.value);
    const touchesSensitiveSecurity = changedPairs.some((v) => SENSITIVE_SECURITY_KEYS.has(v.key));

    if (touchesSensitiveSecurity) {
      const confirmPassword =
        typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
      if (!confirmPassword) {
        res.status(403).json({
          error: 'Administrator password confirmation is required to modify security or session settings.',
          requiresPasswordConfirmation: true,
        });
        return;
      }
      const adminUser = await prisma.user.findUnique({
        where: { id: req.auth!.userId },
        select: { passwordHash: true },
      });
      const validPw = adminUser ? await verifyPassword(confirmPassword, adminUser.passwordHash) : false;
      if (!validPw) {
        res.status(403).json({
          error: 'Incorrect administrator password. Security settings were not modified.',
          requiresPasswordConfirmation: true,
        });
        return;
      }
    }

    const oldDiff: Record<string, string> = {};
    const newDiff: Record<string, string> = {};
    for (const item of changedPairs) {
      oldDiff[item.key] = existingMap.get(item.key) ?? '(default)';
      newDiff[item.key] = item.key === 'ORG_LOGO_URL' ? '[UPDATED_LOGO]' : item.value;
    }

    await prisma.$transaction(async (tx) => {
      for (const item of validated) {
        await tx.systemSetting.upsert({
          where: { key: item.key },
          update: { value: item.value, updatedBy: req.auth!.userId },
          create: { key: item.key, value: item.value, updatedBy: req.auth!.userId },
        });
      }
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'SYSTEM_SETTINGS_UPDATED',
        entityType: 'SYSTEM_SETTING',
        entityId: 'global',
        previousValue: oldDiff,
        newValue: newDiff,
        ipAddress: req.ip,
        tx,
      });
    });

    const payload = await getAdminSettingsPayload(req.auth?.sessionId);
    res.json({
      message: `Organisation settings updated cleanly (${changedPairs.length || validated.length} setting${(changedPairs.length || validated.length) === 1 ? '' : 's'} saved).`,
      ...payload,
    });
  } catch (err: any) {
    if (err?.message && !err?.code) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.get('/settings/otp-analytics', async (req, res, next) => {
  try {
    const q = req.query;
    const data = await getOtpAnalyticsAndEmployees({
      period: typeof q.period === 'string' ? q.period : undefined,
      from: typeof q.from === 'string' ? q.from : undefined,
      to: typeof q.to === 'string' ? q.to : undefined,
      search: typeof q.search === 'string' ? q.search : undefined,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

const employeeOtpPolicySchema = z.object({
  customHourlyLimitEnabled: z.boolean().optional(),
  customHourlyLimit: z.number().int().min(1).max(1000).nullable().optional(),
  customDailyLimitEnabled: z.boolean().optional(),
  customDailyLimit: z.number().int().min(1).max(1000).nullable().optional(),
  customMonthlyLimitEnabled: z.boolean().optional(),
  customMonthlyLimit: z.number().int().min(1).max(10000).nullable().optional(),
  clearLockout: z.boolean().optional(),
});

router.put('/settings/otp-employee/:employeeId', async (req, res, next) => {
  try {
    const employeeId = String(req.params.employeeId);
    const parsed = employeeOtpPolicySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid employee OTP policy.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: employeeId },
      select: { id: true, fullName: true },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const d = parsed.data;
    const policy = await prisma.$transaction(async (tx) => {
      const updated = await tx.employeeOtpPolicy.upsert({
        where: { employeeId: emp.id },
        update: {
          ...(d.customHourlyLimitEnabled !== undefined
            ? { customHourlyLimitEnabled: d.customHourlyLimitEnabled }
            : {}),
          ...(d.customHourlyLimit !== undefined ? { customHourlyLimit: d.customHourlyLimit } : {}),
          ...(d.customDailyLimitEnabled !== undefined
            ? { customDailyLimitEnabled: d.customDailyLimitEnabled }
            : {}),
          ...(d.customDailyLimit !== undefined ? { customDailyLimit: d.customDailyLimit } : {}),
          ...(d.customMonthlyLimitEnabled !== undefined
            ? { customMonthlyLimitEnabled: d.customMonthlyLimitEnabled }
            : {}),
          ...(d.customMonthlyLimit !== undefined ? { customMonthlyLimit: d.customMonthlyLimit } : {}),
          ...(d.clearLockout ? { lockedUntil: null, lockReason: null } : {}),
          updatedBy: req.auth!.userId,
        },
        create: {
          employeeId: emp.id,
          customHourlyLimitEnabled: d.customHourlyLimitEnabled ?? false,
          customHourlyLimit: d.customHourlyLimit ?? null,
          customDailyLimitEnabled: d.customDailyLimitEnabled ?? false,
          customDailyLimit: d.customDailyLimit ?? null,
          customMonthlyLimitEnabled: d.customMonthlyLimitEnabled ?? false,
          customMonthlyLimit: d.customMonthlyLimit ?? null,
          lockedUntil: null,
          lockReason: null,
          updatedBy: req.auth!.userId,
        },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: d.clearLockout ? 'EMPLOYEE_OTP_LOCKOUT_CLEARED' : 'EMPLOYEE_OTP_POLICY_UPDATED',
        entityType: 'EMPLOYEE_OTP_POLICY',
        entityId: emp.id,
        newValue: d,
        ipAddress: req.ip,
        tx,
      });

      return updated;
    });

    res.json({
      message: d.clearLockout
        ? `Temporary OTP lockout cleared for ${emp.fullName}.`
        : `OTP policy updated for ${emp.fullName}.`,
      policy,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/settings/test-email', async (req, res, next) => {
  try {
    // Rate limit test emails (max 5 per 10 minutes per Admin)
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentTests = await prisma.auditLog.count({
      where: {
        performedBy: req.auth!.userId,
        action: 'TEST_EMAIL_SENT',
        createdAt: { gte: tenMinAgo },
      },
    });
    if (recentTests >= 5) {
      res.status(429).json({
        error: 'Test email rate limit reached (max 5 tests per 10 minutes). Please wait shortly.',
      });
      return;
    }

    const adminUser = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: { email: true },
    });
    const rawRecipient =
      typeof req.body?.recipient === 'string' && req.body.recipient.trim()
        ? req.body.recipient.trim().toLowerCase()
        : adminUser?.email || '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawRecipient)) {
      res.status(400).json({ error: 'Please provide a valid recipient email address.' });
      return;
    }

    const configuredSender = (await getSettingValue('EMAIL_SENDER_ADDRESS')) || env.emailFrom || env.smtpFrom;
    const testedAt = new Date().toISOString();
    try {
      const delivery = await sendTransactionalEmail({
        to: rawRecipient,
        from: configuredSender,
        subject: 'LCAPTECH Organisation Settings — Email Configuration Test',
        text: `This is an automated test email from the LCAPTECH Admin Control Centre verifying ${env.emailProvider.toUpperCase()} delivery at ${testedAt}.`,
      });

      const resultObj = {
        status: 'SUCCESS',
        providerStatus: delivery.mode === 'resend' ? 'ACCEPTED_BY_RESEND' : 'TEST_MOCK_ACCEPTED',
        deliveryNote:
          delivery.mode === 'resend'
            ? 'Resend accepted the email for delivery (final inbox arrival depends on recipient mail server).'
            : 'Test transport accepted the email.',
        messageId: delivery.messageId || null,
        mode: delivery.mode,
        recipient: rawRecipient,
        sender: configuredSender,
        testedAt,
        testedBy: adminUser?.email || req.auth!.userId,
      };

      await prisma.$transaction(async (tx) => {
        await tx.systemSetting.upsert({
          where: { key: 'LAST_TEST_EMAIL_RESULT' },
          update: { value: JSON.stringify(resultObj), updatedBy: req.auth!.userId },
          create: {
            key: 'LAST_TEST_EMAIL_RESULT',
            value: JSON.stringify(resultObj),
            updatedBy: req.auth!.userId,
          },
        });
        await recordAuditLog({
          performedBy: req.auth!.userId,
          action: 'TEST_EMAIL_SENT',
          entityType: 'SYSTEM_SETTING',
          entityId: 'email_test',
          newValue: resultObj,
          ipAddress: req.ip,
          tx,
        });
      });

      res.json({
        message: `Test email sent successfully to ${rawRecipient}.`,
        result: resultObj,
      });
    } catch (mailErr: any) {
      const resultObj = {
        status: 'FAILED',
        recipient: rawRecipient,
        testedAt,
        testedBy: adminUser?.email || req.auth!.userId,
        error: mailErr?.message || 'Email delivery failed.',
      };
      await prisma.systemSetting.upsert({
        where: { key: 'LAST_TEST_EMAIL_RESULT' },
        update: { value: JSON.stringify(resultObj), updatedBy: req.auth!.userId },
        create: {
          key: 'LAST_TEST_EMAIL_RESULT',
          value: JSON.stringify(resultObj),
          updatedBy: req.auth!.userId,
        },
      });
      res.status(502).json({
        error: resultObj.error,
        result: resultObj,
      });
    }
  } catch (err) {
    next(err);
  }
});

router.delete('/settings/sessions/:sessionId', async (req, res, next) => {
  try {
    const sessionId = String(req.params.sessionId);
    if (req.auth?.sessionId && sessionId === req.auth.sessionId) {
      res.status(400).json({ error: 'Cannot revoke your own current active session from this list.' });
      return;
    }

    const existing = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!existing || existing.revokedAt) {
      res.status(404).json({ error: 'Active session not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'SESSION_REVOKED',
        entityType: 'SESSION',
        entityId: sessionId,
        newValue: { targetUserId: existing.userId },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Session revoked successfully.' });
  } catch (err) {
    next(err);
  }
});

/* ============================================================================
 * SUPER ADMIN — ADMINISTRATOR ACCOUNT MANAGEMENT
 * ========================================================================== */

const createAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  phoneNumber: z.string().trim().min(7, 'Please enter a valid phone number.').max(25),
  designation: z.string().trim().min(2, 'Designation is required.').max(100),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

const updateAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phoneNumber: z.string().trim().min(7).max(25).optional(),
  designation: z.string().trim().min(2).max(100).optional(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

function isPrimarySuperAdminUser(user: { email: string; adminProfile?: { isSuperAdmin: boolean } | null }): boolean {
  return Boolean((env.adminEmail && user.email === env.adminEmail) || user.adminProfile?.isSuperAdmin);
}

router.get('/admins', async (_req, res, next) => {
  try {
    const admins = await prisma.user.findMany({
      where: { role: Role.ADMIN, deletedAt: null },
      include: { adminProfile: true },
      orderBy: { createdAt: 'asc' },
    });

    const formatted = admins
      .map((u) => {
        const superAdmin = isPrimarySuperAdminUser(u);
        return {
          id: u.id,
          email: u.email,
          accountStatus: u.accountStatus,
          mustChangePassword: u.mustChangePassword,
          createdAt: u.createdAt,
          isSuperAdmin: superAdmin,
          adminCode: u.adminProfile?.adminCode || (superAdmin ? 'ADM-0001' : 'ADM-ADMIN'),
          fullName: u.adminProfile?.fullName || (superAdmin ? 'System Administrator' : u.email),
          phoneNumber: u.adminProfile?.phoneNumber || null,
          designation:
            u.adminProfile?.designation || (superAdmin ? 'Super Administrator' : 'Administrator'),
        };
      })
      .sort((a, b) => Number(b.isSuperAdmin) - Number(a.isSuperAdmin));

    res.json({ admins: formatted });
  } catch (err) {
    next(err);
  }
});

router.post('/admins', requireSuperAdmin, async (req, res, next) => {
  try {
    const parsed = createAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid administrator details.' });
      return;
    }

    const { fullName, email, phoneNumber, designation, accountStatus } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const initialPassword = env.isProduction ? generateTemporaryPassword() : email;
    const passwordHash = await hashPassword(initialPassword);
    const totalAdmins = await prisma.adminProfile.count();
    const adminCode = `ADM-${String(totalAdmins + 2).padStart(4, '0')}`;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: Role.ADMIN,
          accountStatus: accountStatus as AccountStatus,
          emailVerifiedAt: new Date(),
          mustChangePassword: true,
        },
      });

      const profile = await tx.adminProfile.create({
        data: {
          userId: user.id,
          adminCode,
          fullName,
          phoneNumber,
          designation,
          isSuperAdmin: false,
          createdById: req.auth!.userId,
        },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_ACCOUNT_CREATED',
        entityType: 'USER',
        entityId: user.id,
        newValue: { email, fullName, designation, accountStatus, adminCode },
        ipAddress: req.ip,
        tx,
      });

      return { user, profile };
    });

    if (env.isProduction) {
      try {
        await sendMail({
          to: email,
          subject: 'LCAPTECH Admin Portal — Account Credentials',
          html: `<p>Hello ${fullName},</p><p>An administrator account has been created for you on the LCAPTECH Portal.</p><p><strong>Login URL:</strong> ${env.appUrl}/admin/login<br/><strong>Email:</strong> ${email}<br/><strong>Temporary Password:</strong> <code>${initialPassword}</code></p><p>You will be required to set a new secure password upon first sign-in.</p>`,
          text: `Hello ${fullName}, your LCAPTECH Admin account is ready at ${env.appUrl}/admin/login. Email: ${email}, Temporary Password: ${initialPassword}. You will be required to change your password on first login.`,
        });
      } catch {
        // Mail delivery is best-effort; credentials are returned once to the Super Admin
      }
    }

    res.status(201).json({
      message: 'Administrator account created successfully.',
      admin: {
        id: created.user.id,
        email: created.user.email,
        accountStatus: created.user.accountStatus,
        mustChangePassword: created.user.mustChangePassword,
        createdAt: created.user.createdAt,
        isSuperAdmin: false,
        adminCode: created.profile.adminCode,
        fullName: created.profile.fullName,
        phoneNumber: created.profile.phoneNumber,
        designation: created.profile.designation,
      },
      credentials: {
        email: created.user.email,
        temporaryPassword: initialPassword,
        isDevelopmentEmailPassword: !env.isProduction,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/admins/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const parsed = updateAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
      return;
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      include: { adminProfile: true },
    });

    if (!target || target.deletedAt !== null || target.role !== Role.ADMIN) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }

    if (isPrimarySuperAdminUser(target) && parsed.data.accountStatus === 'INACTIVE') {
      res.status(403).json({ error: 'The primary Super Administrator account cannot be deactivated.' });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.data.accountStatus) {
        await tx.user.update({
          where: { id: target.id },
          data: { accountStatus: parsed.data.accountStatus as AccountStatus },
        });
        if (parsed.data.accountStatus === 'INACTIVE') {
          await tx.session.updateMany({
            where: { userId: target.id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }

      if (target.adminProfile) {
        await tx.adminProfile.update({
          where: { userId: target.id },
          data: {
            fullName: parsed.data.fullName ?? target.adminProfile.fullName,
            phoneNumber: parsed.data.phoneNumber ?? target.adminProfile.phoneNumber,
            designation: parsed.data.designation ?? target.adminProfile.designation,
          },
        });
      }

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_ACCOUNT_UPDATED',
        entityType: 'USER',
        entityId: target.id,
        newValue: parsed.data,
        ipAddress: req.ip,
        tx,
      });

      return tx.user.findUniqueOrThrow({
        where: { id: target.id },
        include: { adminProfile: true },
      });
    });

    res.json({
      message: 'Administrator account updated.',
      admin: {
        id: updated.id,
        email: updated.email,
        accountStatus: updated.accountStatus,
        mustChangePassword: updated.mustChangePassword,
        createdAt: updated.createdAt,
        isSuperAdmin: isPrimarySuperAdminUser(updated),
        adminCode: updated.adminProfile?.adminCode || 'ADM-0001',
        fullName: updated.adminProfile?.fullName || updated.email,
        phoneNumber: updated.adminProfile?.phoneNumber || null,
        designation: updated.adminProfile?.designation || 'Administrator',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admins/:id/reset-password', requireSuperAdmin, async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const target = await prisma.user.findUnique({
      where: { id: targetId },
      include: { adminProfile: true },
    });

    if (!target || target.deletedAt !== null || target.role !== Role.ADMIN) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }

    if (isPrimarySuperAdminUser(target)) {
      res.status(403).json({
        error: 'The primary Super Administrator password cannot be reset via Admin Management.',
      });
      return;
    }

    const nextPassword = env.isProduction ? generateTemporaryPassword() : target.email;
    const passwordHash = await hashPassword(nextPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          passwordHash,
          mustChangePassword: true,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await tx.session.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_PASSWORD_RESET',
        entityType: 'USER',
        entityId: target.id,
        newValue: { mustChangePassword: true },
        ipAddress: req.ip,
        tx,
      });
    });

    if (env.isProduction) {
      try {
        await sendMail({
          to: target.email,
          subject: 'LCAPTECH Admin Portal — Password Reset',
          html: `<p>Your LCAPTECH Administrator password has been reset by the Super Administrator.</p><p><strong>Temporary Password:</strong> <code>${nextPassword}</code></p><p>Please sign in at ${env.appUrl}/admin/login and set a new secure password.</p>`,
          text: `Your LCAPTECH Administrator password has been reset. Temporary Password: ${nextPassword}. Sign in at ${env.appUrl}/admin/login.`,
        });
      } catch {
        // Best-effort email
      }
    }

    res.json({
      message: 'Administrator password reset successfully.',
      credentials: {
        email: target.email,
        temporaryPassword: nextPassword,
        isDevelopmentEmailPassword: !env.isProduction,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/admins/:id', requireSuperAdmin, async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const target = await prisma.user.findUnique({
      where: { id: targetId },
      include: { adminProfile: true },
    });

    if (!target || target.deletedAt !== null || target.role !== Role.ADMIN) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }

    if (isPrimarySuperAdminUser(target)) {
      res.status(403).json({
        error: 'The primary Super Administrator account is protected and cannot be deleted.',
      });
      return;
    }

    if (targetId === req.auth!.userId) {
      res.status(400).json({ error: 'You cannot delete your own administrator account.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          accountStatus: AccountStatus.ARCHIVED,
          deletedAt: new Date(),
        },
      });
      await tx.session.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_ACCOUNT_DELETED',
        entityType: 'USER',
        entityId: target.id,
        previousValue: { email: target.email },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Administrator account deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;

