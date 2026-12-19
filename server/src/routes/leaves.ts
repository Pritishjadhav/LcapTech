import { Router } from 'express';
import {
  LeaveDurationType,
  LeaveRequestStatus,
  LeaveType,
  Prisma,
  Role,
  WorkLogApprovalStatus,
} from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { createNotification } from '../services/notifications.js';
import { publishPortalEvent } from '../services/realtime.js';
import {
  adjustEmployeeLeaveBalanceByAdmin,
  approveLeaveRequestByAdmin,
  computeEmployeeLeaveBalance,
  computeLeaveDaysAndBreakdown,
  notifyActiveAdmins,
  rejectLeaveRequestByAdmin,
  validateLeaveBalanceForBreakdown,
} from '../services/leaveService.js';
import {
  formatDateISO,
  getMonthBoundsKolkata,
  getTodayKolkataISO,
  parseDateISO,
  resolveDateRange,
} from '../utils/dates.js';

const router = Router();
router.use(requireAuth, requirePasswordChanged);

const leaveConfigSchema = z.object({
  monthlyPaidAllowance: z.coerce.number().min(0).max(31),
  monthlyUnpaidAllowance: z.coerce.number().min(0).max(31),
  additionalLeaves: z.coerce.number().min(0).max(365).default(0),
  carryForwardEnabled: z.boolean().default(false),
  carryForwardLimit: z.coerce.number().min(0).max(60).default(0),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  remarks: z.string().trim().max(500).optional(),
});

const customAllocationSchema = z.object({
  monthKey: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paidAllowance: z.coerce.number().min(0).max(365),
  unpaidAllowance: z.coerce.number().min(0).max(365),
  additionalLeaves: z.coerce.number().min(0).max(365).default(0),
  carryForwardLeaves: z.coerce.number().min(0).max(365).default(0),
  remarks: z.string().trim().max(500).optional(),
});

const applyLeaveSchema = z.object({
  leaveType: z.enum(['PAID', 'UNPAID']),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationType: z.enum(['FULL_DAY', 'HALF_DAY']).default('FULL_DAY'),
  reason: z.string().trim().min(5, 'Please provide a clear reason for leave (min 5 chars).').max(1000),
});

/* ============================================================================
 * ADMIN LEAVE CONFIGURATION & COMPANY-WIDE MONITORING
 * ========================================================================== */

router.get('/admin/config/:employeeId', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const employeeId = String(req.params.employeeId);
    const emp = await prisma.employeeProfile.findUnique({
      where: { id: employeeId },
      include: {
        leaveConfig: true,
        monthlyLeaveAllocs: { orderBy: { effectiveFrom: 'desc' } },
      },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const balance = await computeEmployeeLeaveBalance(emp.id, getMonthBoundsKolkata());

    res.json({
      config: emp.leaveConfig
        ? {
            ...emp.leaveConfig,
            monthlyPaidAllowance: Number(emp.leaveConfig.monthlyPaidAllowance),
            monthlyUnpaidAllowance: Number(emp.leaveConfig.monthlyUnpaidAllowance),
            additionalLeaves: Number(emp.leaveConfig.additionalLeaves),
            carryForwardLimit: Number(emp.leaveConfig.carryForwardLimit),
            effectiveFrom: formatDateISO(emp.leaveConfig.effectiveFrom),
            effectiveTo: emp.leaveConfig.effectiveTo
              ? formatDateISO(emp.leaveConfig.effectiveTo)
              : null,
          }
        : null,
      customAllocations: emp.monthlyLeaveAllocs.map((a) => ({
        ...a,
        effectiveFrom: formatDateISO(a.effectiveFrom),
        effectiveTo: formatDateISO(a.effectiveTo),
        paidAllowance: Number(a.paidAllowance),
        unpaidAllowance: Number(a.unpaidAllowance),
        additionalLeaves: Number(a.additionalLeaves),
        carryForwardLeaves: Number(a.carryForwardLeaves),
      })),
      currentMonthBalance: balance,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/config/:employeeId', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const employeeId = String(req.params.employeeId);
    const parsed = leaveConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid leave configuration.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: employeeId },
      include: {
        user: { select: { id: true, email: true } },
        leaveConfig: true,
      },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const d = parsed.data;
    const effFrom = parseDateISO(d.effectiveFrom);
    const effTo = d.effectiveTo ? parseDateISO(d.effectiveTo) : null;
    if (effTo && effFrom > effTo) {
      res.status(400).json({ error: 'Effective From date cannot be after Effective To date.' });
      return;
    }

    const isNew = !emp.leaveConfig;

    const saved = await prisma.$transaction(async (tx) => {
      const cfg = await tx.employeeLeaveConfig.upsert({
        where: { employeeId: emp.id },
        create: {
          employeeId: emp.id,
          monthlyPaidAllowance: new Prisma.Decimal(d.monthlyPaidAllowance.toFixed(2)),
          monthlyUnpaidAllowance: new Prisma.Decimal(d.monthlyUnpaidAllowance.toFixed(2)),
          additionalLeaves: new Prisma.Decimal(d.additionalLeaves.toFixed(2)),
          carryForwardEnabled: d.carryForwardEnabled,
          carryForwardLimit: new Prisma.Decimal(d.carryForwardLimit.toFixed(2)),
          effectiveFrom: effFrom,
          effectiveTo: effTo,
          remarks: d.remarks || null,
          configuredBy: req.auth!.userId,
        },
        update: {
          monthlyPaidAllowance: new Prisma.Decimal(d.monthlyPaidAllowance.toFixed(2)),
          monthlyUnpaidAllowance: new Prisma.Decimal(d.monthlyUnpaidAllowance.toFixed(2)),
          additionalLeaves: new Prisma.Decimal(d.additionalLeaves.toFixed(2)),
          carryForwardEnabled: d.carryForwardEnabled,
          carryForwardLimit: new Prisma.Decimal(d.carryForwardLimit.toFixed(2)),
          effectiveFrom: effFrom,
          effectiveTo: effTo,
          remarks: d.remarks || null,
          configuredBy: req.auth!.userId,
        },
      });

      await createNotification({
        userId: emp.user.id,
        notificationType: isNew ? 'LEAVE_ALLOWANCE_ASSIGNED' : 'LEAVE_ALLOWANCE_UPDATED',
        title: isNew ? 'Leave Allowance Assigned' : 'Leave Allowance Updated',
        message: `Admin ${isNew ? 'assigned' : 'updated'} your leave allowance: ${d.monthlyPaidAllowance} Paid / ${d.monthlyUnpaidAllowance} Unpaid leaves per month${d.additionalLeaves > 0 ? ` (+${d.additionalLeaves} additional)` : ''}.`,
        relatedRecordId: cfg.id,
        linkPath: '/employee/dashboard?tab=leaves',
        emailTo: emp.user.email,
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: isNew ? 'LEAVE_ALLOWANCE_ASSIGNED' : 'LEAVE_ALLOWANCE_UPDATED',
        entityType: 'EMPLOYEE_LEAVE_CONFIG',
        entityId: cfg.id,
        newValue: {
          employeeId: emp.id,
          monthlyPaidAllowance: d.monthlyPaidAllowance,
          monthlyUnpaidAllowance: d.monthlyUnpaidAllowance,
          additionalLeaves: d.additionalLeaves,
        },
        ipAddress: req.ip,
        tx,
      });

      return cfg;
    });

    res.json({
      message: `Leave configuration ${isNew ? 'assigned' : 'updated'} for ${emp.fullName}.`,
      config: saved,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/allocations/:employeeId', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const employeeId = String(req.params.employeeId);
    const parsed = customAllocationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid allocation.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: employeeId },
      include: { user: { select: { id: true, email: true } } },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const d = parsed.data;
    const effFrom = parseDateISO(d.effectiveFrom);
    const effTo = parseDateISO(d.effectiveTo);
    if (effFrom > effTo) {
      res.status(400).json({ error: 'Effective From date cannot be after Effective To date.' });
      return;
    }

    const alloc = await prisma.$transaction(async (tx) => {
      const created = await tx.monthlyLeaveAllocation.create({
        data: {
          employeeId: emp.id,
          monthKey: d.monthKey || null,
          effectiveFrom: effFrom,
          effectiveTo: effTo,
          paidAllowance: new Prisma.Decimal(d.paidAllowance.toFixed(2)),
          unpaidAllowance: new Prisma.Decimal(d.unpaidAllowance.toFixed(2)),
          additionalLeaves: new Prisma.Decimal(d.additionalLeaves.toFixed(2)),
          carryForwardLeaves: new Prisma.Decimal(d.carryForwardLeaves.toFixed(2)),
          remarks: d.remarks || null,
          configuredBy: req.auth!.userId,
        },
      });

      await createNotification({
        userId: emp.user.id,
        notificationType: 'LEAVE_ALLOWANCE_UPDATED',
        title: 'Custom Leave Allocation Added',
        message: `Admin configured a custom leave allowance (${d.paidAllowance} Paid, ${d.unpaidAllowance} Unpaid) for ${d.monthKey || `${d.effectiveFrom} to ${d.effectiveTo}`}.`,
        relatedRecordId: created.id,
        linkPath: '/employee/dashboard?tab=leaves',
        emailTo: emp.user.email,
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'CUSTOM_LEAVE_ALLOCATION_CREATED',
        entityType: 'MONTHLY_LEAVE_ALLOCATION',
        entityId: created.id,
        newValue: { employeeId: emp.id, monthKey: d.monthKey, paidAllowance: d.paidAllowance },
        ipAddress: req.ip,
        tx,
      });

      return created;
    });

    res.status(201).json({ message: 'Custom leave allocation saved.', allocation: alloc });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/allocations/:allocId', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const allocId = String(req.params.allocId);
    await prisma.monthlyLeaveAllocation.delete({ where: { id: allocId } });
    res.json({ message: 'Custom leave allocation removed.' });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/requests', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const from = typeof req.query.from === 'string' && req.query.from ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? req.query.to : undefined;
    const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : undefined;
    const period = typeof req.query.period === 'string' && req.query.period ? req.query.period : 'month';
    const employeeId = typeof req.query.employeeId === 'string' && req.query.employeeId ? req.query.employeeId : undefined;
    const managerId = typeof req.query.managerId === 'string' && req.query.managerId ? req.query.managerId : undefined;
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const leaveType = typeof req.query.leaveType === 'string' && req.query.leaveType ? req.query.leaveType : undefined;

    const { start, end } = resolveDateRange({
      period: from && to ? undefined : month ? undefined : period,
      from,
      to,
      month,
    });

    const requests = await prisma.leaveRequest.findMany({
      where: {
        fromDate: { lte: end },
        toDate: { gte: start },
        employee: { user: { deletedAt: null } },
        ...(employeeId ? { employeeId } : {}),
        ...(managerId ? { reportingManagerId: managerId } : {}),
        ...(status ? { status: status as LeaveRequestStatus } : {}),
        ...(leaveType ? { leaveType: leaveType as LeaveType } : {}),
      },
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
        reportingManager: { select: { id: true, fullName: true } },
      },
      orderBy: { appliedAt: 'desc' },
    });

    const uniqueEmpIds = Array.from(new Set(requests.map((r) => r.employeeId)));
    const monthBounds = getMonthBoundsKolkata();
    const balanceMap = new Map<string, number>();
    await Promise.all(
      uniqueEmpIds.map(async (empId) => {
        const bal = await computeEmployeeLeaveBalance(empId, monthBounds);
        balanceMap.set(empId, bal.availableLeaves);
      })
    );

    res.json({
      period: { from: formatDateISO(start), to: formatDateISO(end) },
      requests: requests.map((r) => ({
        id: r.id,
        employeeId: r.employeeId,
        employeeCode: r.employee.employeeCode,
        employeeName: r.employee.fullName,
        reportingManagerName: r.reportingManager?.fullName || 'Unassigned',
        leaveType: r.leaveType,
        fromDate: formatDateISO(r.fromDate),
        toDate: formatDateISO(r.toDate),
        durationType: r.durationType,
        totalDays: Number(r.totalDays),
        reason: r.reason,
        status: r.status,
        appliedAt: r.appliedAt.toISOString(),
        adminDecisionAt: r.adminDecisionAt
          ? r.adminDecisionAt.toISOString()
          : r.managerDecisionAt
            ? r.managerDecisionAt.toISOString()
            : null,
        adminRemarks: r.adminRemarks || r.managerRemarks,
        rejectionReason: r.rejectionReason,
        remainingBalance: balanceMap.get(r.employeeId) ?? 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/:id/approve', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const updated = await approveLeaveRequestByAdmin({
      leaveRequestId: String(req.params.id),
      adminUserId: req.auth!.userId,
      remarks: typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : undefined,
      allowOverride: Boolean(req.body?.allowOverride),
      ipAddress: req.ip,
    });
    publishPortalEvent({
      type: 'leave.updated',
      employeeId: updated.employeeId,
      entityId: updated.id,
    });
    res.json({ message: 'Leave request approved.', request: updated });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.post('/admin/:id/reject', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    const updated = await rejectLeaveRequestByAdmin({
      leaveRequestId: String(req.params.id),
      adminUserId: req.auth!.userId,
      reason,
      ipAddress: req.ip,
    });
    publishPortalEvent({
      type: 'leave.updated',
      employeeId: updated.employeeId,
      entityId: updated.id,
    });
    res.json({ message: 'Leave request rejected.', request: updated });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.post('/admin/adjust-balance/:employeeId', requireRole(Role.ADMIN), async (req, res, next) => {
  try {
    const adjustSchema = z.object({
      monthKey: z.string().regex(/^\d{4}-\d{2}$/),
      leaveType: z.enum(['PAID', 'UNPAID']),
      deltaDays: z.coerce.number().min(-31).max(31).refine((v) => v !== 0, 'Delta cannot be 0.'),
      remarks: z.string().trim().min(3, 'Adjustment reason is required.').max(500),
    });
    const parsed = adjustSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid balance adjustment.' });
      return;
    }

    const after = await adjustEmployeeLeaveBalanceByAdmin({
      employeeId: String(req.params.employeeId),
      monthKey: parsed.data.monthKey,
      leaveType: parsed.data.leaveType as LeaveType,
      deltaDays: parsed.data.deltaDays,
      remarks: parsed.data.remarks,
      adminUserId: req.auth!.userId,
      ipAddress: req.ip,
    });

    publishPortalEvent({
      type: 'leave.updated',
      employeeId: String(req.params.employeeId),
    });

    res.json({ message: 'Leave balance adjusted cleanly.', balance: after });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

/* ============================================================================
 * EMPLOYEE LEAVE MANAGEMENT
 * ========================================================================== */

router.get('/employee/summary', requireRole(Role.EMPLOYEE), async (req, res, next) => {
  try {
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
      include: {
        reportingManager: { select: { id: true, fullName: true, designation: true } },
      },
    });
    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const from = typeof req.query.from === 'string' && req.query.from ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' && req.query.to ? req.query.to : undefined;
    const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : undefined;
    const period = typeof req.query.period === 'string' && req.query.period ? req.query.period : 'month';

    let range = resolveDateRange({
      period: from && to ? undefined : month ? undefined : period,
      from,
      to,
      month,
    });
    if (period === 'all' && !from && !to && !month && profile.dateOfJoining) {
      range = {
        start: new Date(Math.min(profile.dateOfJoining.getTime(), range.end.getTime())),
        end: range.end,
      };
    }

    const [balance, requests] = await Promise.all([
      computeEmployeeLeaveBalance(profile.id, range),
      prisma.leaveRequest.findMany({
        where: {
          employeeId: profile.id,
          fromDate: { lte: range.end },
          toDate: { gte: range.start },
        },
        include: {
          reportingManager: { select: { fullName: true } },
        },
        orderBy: { appliedAt: 'desc' },
      }),
    ]);

    res.json({
      employee: {
        id: profile.id,
        employeeCode: profile.employeeCode,
        fullName: profile.fullName,
        reportingManager: profile.reportingManager,
      },
      balance,
      requests: requests.map((r) => ({
        id: r.id,
        leaveType: r.leaveType,
        fromDate: formatDateISO(r.fromDate),
        toDate: formatDateISO(r.toDate),
        durationType: r.durationType,
        totalDays: Number(r.totalDays),
        reason: r.reason,
        status: r.status,
        appliedAt: r.appliedAt.toISOString(),
        adminDecisionAt: r.adminDecisionAt
          ? r.adminDecisionAt.toISOString()
          : r.managerDecisionAt
            ? r.managerDecisionAt.toISOString()
            : null,
        adminRemarks: r.adminRemarks || r.managerRemarks,
        rejectionReason: r.rejectionReason,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/employee/apply', requireRole(Role.EMPLOYEE), async (req, res, next) => {
  try {
    const parsed = applyLeaveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid leave request.' });
      return;
    }

    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
    });
    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const d = parsed.data;
    const todayKolkataISO = getTodayKolkataISO();
    if (d.fromDate < todayKolkataISO || d.toDate < todayKolkataISO) {
      res.status(400).json({
        error: 'Leave cannot be applied for past dates. Please select today or a future date.',
      });
      return;
    }
    if (d.toDate < d.fromDate) {
      res.status(400).json({
        error: 'To Date must be on or after From Date.',
      });
      return;
    }

    const durationType = d.durationType as LeaveDurationType;
    const leaveType = d.leaveType as LeaveType;
    const fromDate = parseDateISO(d.fromDate);
    const toDate = parseDateISO(d.toDate);

    const { totalDays, monthlyBreakdown, dates } = await computeLeaveDaysAndBreakdown(
      d.fromDate,
      d.toDate,
      durationType
    );

    // Prevent overlapping leave requests
    const overlapping = await prisma.leaveRequest.findFirst({
      where: {
        employeeId: profile.id,
        status: {
          in: [
            LeaveRequestStatus.PENDING_ADMIN_APPROVAL,
            LeaveRequestStatus.PENDING_MANAGER_APPROVAL,
            LeaveRequestStatus.APPROVED,
          ],
        },
        fromDate: { lte: toDate },
        toDate: { gte: fromDate },
      },
    });
    if (overlapping) {
      res.status(409).json({
        error: `You already have an active/pending leave request overlapping ${formatDateISO(overlapping.fromDate)} to ${formatDateISO(overlapping.toDate)}.`,
      });
      return;
    }

    // Prevent conflicting full-day work logs
    if (durationType === LeaveDurationType.FULL_DAY) {
      const conflictingLog = await prisma.workLog.findFirst({
        where: {
          employeeId: profile.id,
          workDate: { in: dates.map(parseDateISO) },
          approvalStatus: {
            notIn: [
              WorkLogApprovalStatus.DRAFT,
              WorkLogApprovalStatus.MANAGER_REJECTED,
              WorkLogApprovalStatus.ADMIN_REJECTED,
            ],
          },
        },
      });
      if (conflictingLog) {
        res.status(409).json({
          error: `Cannot apply for Full Day leave on ${formatDateISO(conflictingLog.workDate)} because a work log already exists for that date.`,
        });
        return;
      }
    }

    // Validate balance reserving pending leave requests
    await validateLeaveBalanceForBreakdown(profile.id, leaveType, monthlyBreakdown, {
      includePendingInCheck: true,
    });

    const created = await prisma.$transaction(async (tx) => {
      const reqRec = await tx.leaveRequest.create({
        data: {
          employeeId: profile.id,
          reportingManagerId: profile.reportingManagerId || null,
          leaveType,
          fromDate,
          toDate,
          durationType,
          totalDays: new Prisma.Decimal(totalDays.toFixed(2)),
          monthlyBreakdown: monthlyBreakdown as unknown as Prisma.InputJsonValue,
          reason: d.reason.trim(),
          status: LeaveRequestStatus.PENDING_ADMIN_APPROVAL,
        },
      });

      await tx.leaveApprovalHistory.create({
        data: {
          leaveRequestId: reqRec.id,
          action: 'SUBMITTED',
          previousStatus: null,
          newStatus: LeaveRequestStatus.PENDING_ADMIN_APPROVAL,
          performedBy: req.auth!.userId,
          remarks: d.reason.trim(),
        },
      });

      await notifyActiveAdmins(
        {
          notificationType: 'LEAVE_REQUEST_SUBMITTED',
          title: 'New Leave Request Submitted',
          message: `${profile.fullName} (${profile.employeeCode}) requested ${totalDays} day(s) of ${leaveType} leave (${d.fromDate} to ${d.toDate}).`,
          relatedRecordId: reqRec.id,
          linkPath: '/admin/dashboard?tab=leaves',
        },
        tx
      );

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'LEAVE_REQUEST_SUBMITTED',
        entityType: 'LEAVE_REQUEST',
        entityId: reqRec.id,
        newValue: { leaveType, fromDate: d.fromDate, toDate: d.toDate, totalDays },
        ipAddress: req.ip,
        tx,
      });

      return reqRec;
    });

    publishPortalEvent({
      type: 'leave.updated',
      employeeId: profile.id,
      targetUserId: req.auth!.userId,
      entityId: created.id,
    });

    res.status(201).json({
      message: 'Leave request submitted to Admin for approval.',
      request: {
        ...created,
        fromDate: formatDateISO(created.fromDate),
        toDate: formatDateISO(created.toDate),
        totalDays: Number(created.totalDays),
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

router.post('/employee/:id/cancel', requireRole(Role.EMPLOYEE), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const profile = await prisma.employeeProfile.findUnique({
      where: { userId: req.auth!.userId },
    });
    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    const reqRec = await prisma.leaveRequest.findUnique({ where: { id } });
    if (!reqRec || reqRec.employeeId !== profile.id) {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }
    if (
      reqRec.status !== LeaveRequestStatus.PENDING_ADMIN_APPROVAL &&
      reqRec.status !== LeaveRequestStatus.PENDING_MANAGER_APPROVAL
    ) {
      res.status(409).json({ error: 'Only pending leave requests can be cancelled.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.leaveRequest.update({
        where: { id: reqRec.id },
        data: { status: LeaveRequestStatus.CANCELLED, cancelledAt: new Date() },
      });
      await tx.leaveApprovalHistory.create({
        data: {
          leaveRequestId: reqRec.id,
          action: 'CANCELLED',
          previousStatus: reqRec.status,
          newStatus: LeaveRequestStatus.CANCELLED,
          performedBy: req.auth!.userId,
        },
      });
      await notifyActiveAdmins(
        {
          notificationType: 'LEAVE_CANCELLED',
          title: 'Leave Request Cancelled',
          message: `${profile.fullName} (${profile.employeeCode}) cancelled their ${reqRec.leaveType} leave request (${formatDateISO(reqRec.fromDate)} to ${formatDateISO(reqRec.toDate)}).`,
          relatedRecordId: reqRec.id,
          linkPath: '/admin/dashboard?tab=leaves',
        },
        tx
      );
    });

    res.json({ message: 'Leave request cancelled.' });
  } catch (err) {
    next(err);
  }
});

export default router;
