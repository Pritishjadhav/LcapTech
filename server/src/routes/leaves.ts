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
import {
  approveLeaveRequestAtomic,
  computeEmployeeLeaveBalance,
  computeLeaveDaysAndBreakdown,
  notifyActiveAdmins,
  rejectLeaveRequestAtomic,
  validateLeaveBalanceForBreakdown,
} from '../services/leaveService.js';
import { formatDateISO, getMonthBoundsKolkata, parseDateISO, resolveDateRange } from '../utils/dates.js';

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
        managerDecisionAt: r.managerDecisionAt ? r.managerDecisionAt.toISOString() : null,
        managerRemarks: r.managerRemarks,
        rejectionReason: r.rejectionReason,
        remainingBalance: balanceMap.get(r.employeeId) ?? 0,
      })),
    });
  } catch (err) {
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
        managerDecisionAt: r.managerDecisionAt ? r.managerDecisionAt.toISOString() : null,
        managerName: r.reportingManager?.fullName || 'Unassigned',
        managerRemarks: r.managerRemarks,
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
      include: {
        reportingManager: { include: { user: { select: { id: true, email: true } } } },
      },
    });
    if (!profile) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }
    if (!profile.reportingManagerId || !profile.reportingManager) {
      res.status(400).json({
        error: 'A reporting manager must be assigned before you can apply for leave.',
      });
      return;
    }

    const d = parsed.data;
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
        status: { in: [LeaveRequestStatus.PENDING_MANAGER_APPROVAL, LeaveRequestStatus.APPROVED] },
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
          reportingManagerId: profile.reportingManagerId,
          leaveType,
          fromDate,
          toDate,
          durationType,
          totalDays: new Prisma.Decimal(totalDays.toFixed(2)),
          monthlyBreakdown: monthlyBreakdown as unknown as Prisma.InputJsonValue,
          reason: d.reason.trim(),
          status: LeaveRequestStatus.PENDING_MANAGER_APPROVAL,
        },
      });

      await tx.leaveApprovalHistory.create({
        data: {
          leaveRequestId: reqRec.id,
          action: 'SUBMITTED',
          previousStatus: null,
          newStatus: LeaveRequestStatus.PENDING_MANAGER_APPROVAL,
          performedBy: req.auth!.userId,
          remarks: d.reason.trim(),
        },
      });

      await createNotification({
        userId: profile.reportingManager!.user.id,
        notificationType: 'LEAVE_REQUEST_SUBMITTED',
        title: 'New Leave Request Submitted',
        message: `${profile.fullName} (${profile.employeeCode}) requested ${totalDays} day(s) of ${leaveType} leave (${d.fromDate} to ${d.toDate}).`,
        relatedRecordId: reqRec.id,
        linkPath: '/manager/dashboard?tab=leaves',
        emailTo: profile.reportingManager!.user.email,
        tx,
      });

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

    res.status(201).json({
      message: 'Leave request submitted to your Reporting Manager.',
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
      include: { reportingManager: { include: { user: { select: { id: true } } } } },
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
    if (reqRec.status !== LeaveRequestStatus.PENDING_MANAGER_APPROVAL) {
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
          previousStatus: LeaveRequestStatus.PENDING_MANAGER_APPROVAL,
          newStatus: LeaveRequestStatus.CANCELLED,
          performedBy: req.auth!.userId,
        },
      });
      if (profile.reportingManager?.user?.id) {
        await createNotification({
          userId: profile.reportingManager.user.id,
          notificationType: 'LEAVE_CANCELLED',
          title: 'Leave Request Cancelled',
          message: `${profile.fullName} cancelled their ${reqRec.leaveType} leave request (${formatDateISO(reqRec.fromDate)} to ${formatDateISO(reqRec.toDate)}).`,
          relatedRecordId: reqRec.id,
          linkPath: '/manager/dashboard?tab=leaves',
          tx,
        });
      }
      await notifyActiveAdmins(
        {
          notificationType: 'LEAVE_CANCELLED',
          title: 'Leave Request Cancelled',
          message: `${profile.fullName} (${profile.employeeCode}) cancelled their ${reqRec.leaveType} leave request.`,
          relatedRecordId: reqRec.id,
        },
        tx
      );
    });

    res.json({ message: 'Leave request cancelled.' });
  } catch (err) {
    next(err);
  }
});

/* ============================================================================
 * MANAGER LEAVE APPROVALS
 * ========================================================================== */

router.get('/manager/requests', requireRole(Role.MANAGER), async (req, res, next) => {
  try {
    const manager = await prisma.managerProfile.findUnique({
      where: { userId: req.auth!.userId },
    });
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const statusFilter = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;

    const requests = await prisma.leaveRequest.findMany({
      where: {
        reportingManagerId: manager.id,
        employee: { user: { deletedAt: null } },
        ...(statusFilter ? { status: statusFilter as LeaveRequestStatus } : {}),
      },
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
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
      requests: requests.map((r) => ({
        id: r.id,
        employeeId: r.employeeId,
        employeeCode: r.employee.employeeCode,
        employeeName: r.employee.fullName,
        leaveType: r.leaveType,
        fromDate: formatDateISO(r.fromDate),
        toDate: formatDateISO(r.toDate),
        durationType: r.durationType,
        totalDays: Number(r.totalDays),
        reason: r.reason,
        status: r.status,
        appliedAt: r.appliedAt.toISOString(),
        managerDecisionAt: r.managerDecisionAt ? r.managerDecisionAt.toISOString() : null,
        rejectionReason: r.rejectionReason,
        availableBalance: balanceMap.get(r.employeeId) ?? 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/manager/:id/approve', requireRole(Role.MANAGER), async (req, res, next) => {
  try {
    const manager = await prisma.managerProfile.findUnique({
      where: { userId: req.auth!.userId },
    });
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const updated = await approveLeaveRequestAtomic({
      leaveRequestId: String(req.params.id),
      managerProfileId: manager.id,
      managerUserId: req.auth!.userId,
      remarks: typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : undefined,
      ipAddress: req.ip,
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

router.post('/manager/:id/reject', requireRole(Role.MANAGER), async (req, res, next) => {
  try {
    const manager = await prisma.managerProfile.findUnique({
      where: { userId: req.auth!.userId },
    });
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    const updated = await rejectLeaveRequestAtomic({
      leaveRequestId: String(req.params.id),
      managerProfileId: manager.id,
      managerUserId: req.auth!.userId,
      reason,
      ipAddress: req.ip,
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

export default router;
