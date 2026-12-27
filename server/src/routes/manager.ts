import { Router } from 'express';
import { AccountStatus, Prisma, Role, WorkLogApprovalStatus } from '@prisma/client';
import { sendStoredAttachment, storedAttachmentExists } from '../utils/attachments.js';
import { prisma } from '../config/prisma.js';
import {
  requireActiveAccount,
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { createNotification } from '../services/notifications.js';
import {
  formatDateISO,
  getMonthBoundsKolkata,
  getTodayKolkataISO,
  parseDateISO,
  resolveDateRange,
} from '../utils/dates.js';
import { sumDecimals } from '../utils/money.js';

const router = Router();
router.use(requireAuth, requireRole(Role.MANAGER), requireActiveAccount, requirePasswordChanged);

async function getManagerProfile(userId: string) {
  return prisma.managerProfile.findUnique({ where: { userId } });
}

/**
 * GET /api/manager/overview
 */
router.get('/overview', async (req, res, next) => {
  try {
    const manager = await getManagerProfile(req.auth!.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const todayDate = parseDateISO(getTodayKolkataISO());
    const { start: monthStart, end: monthEnd } = getMonthBoundsKolkata();

    const [assignedEmployees, todayLogs, monthLogs, pendingApprovalsCount] = await Promise.all([
      prisma.employeeProfile.findMany({
        where: { reportingManagerId: manager.id, user: { deletedAt: null } },
        select: { id: true, user: { select: { accountStatus: true } } },
      }),
      prisma.workLog.findMany({
        where: { reportingManagerId: manager.id, workDate: todayDate },
      }),
      prisma.workLog.findMany({
        where: {
          reportingManagerId: manager.id,
          workDate: { gte: monthStart, lte: monthEnd },
        },
      }),
      prisma.workLog.count({
        where: {
          reportingManagerId: manager.id,
          approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
        },
      }),
    ]);

    const activeEmployees = assignedEmployees.filter(
      (e) => e.user.accountStatus === AccountStatus.ACTIVE
    ).length;

    const todaySubmittedHours = sumDecimals(
      todayLogs
        .filter((l) => l.approvalStatus !== WorkLogApprovalStatus.DRAFT)
        .map((l) => l.hoursWorked)
    ).toFixed(2);

    const approvedHours = sumDecimals(
      monthLogs
        .filter(
          (l) =>
            l.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
            l.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
            l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
        )
        .map((l) => l.hoursWorked)
    ).toFixed(2);

    const rejectedRequests = monthLogs.filter(
      (l) =>
        l.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
        l.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED
    ).length;

    const monthlyTeamHours = sumDecimals(
      monthLogs
        .filter((l) => l.approvalStatus !== WorkLogApprovalStatus.DRAFT)
        .map((l) => l.hoursWorked)
    ).toFixed(2);

    res.json({
      manager: {
        managerCode: manager.managerCode,
        fullName: manager.fullName,
        department: manager.department,
        designation: manager.designation,
      },
      metrics: {
        totalAssignedEmployees: assignedEmployees.length,
        activeEmployees,
        todaySubmittedHours,
        pendingApprovals: pendingApprovalsCount,
        approvedHours,
        rejectedRequests,
        monthlyTeamHours,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/manager/profile & PUT /api/manager/profile
 */
router.get('/profile', async (req, res, next) => {
  try {
    const manager = await prisma.managerProfile.findUnique({
      where: { userId: req.auth!.userId },
      include: { user: { select: { email: true, accountStatus: true } } },
    });
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }
    res.json({
      profile: {
        id: manager.id,
        managerCode: manager.managerCode,
        email: manager.user.email,
        accountStatus: manager.user.accountStatus,
        fullName: manager.fullName,
        phoneNumber: manager.phoneNumber,
        department: manager.department,
        designation: manager.designation,
        dateOfJoining: formatDateISO(manager.dateOfJoining),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', async (req, res, next) => {
  try {
    const fullName = String(req.body?.fullName || '').trim();
    const phoneNumber = String(req.body?.phoneNumber || '').trim();
    if (fullName.length < 2 || !/^[+\d\s().-]{10,16}$/.test(phoneNumber)) {
      res.status(400).json({ error: 'Valid full name and phone number are required.' });
      return;
    }

    const updated = await prisma.managerProfile.update({
      where: { userId: req.auth!.userId },
      data: { fullName, phoneNumber },
    });
    await recordAuditLog({
      performedBy: req.auth!.userId,
      action: 'MANAGER_PROFILE_UPDATED',
      entityType: 'MANAGER_PROFILE',
      entityId: updated.id,
      ipAddress: req.ip,
    });
    res.json({ message: 'Manager profile updated successfully.' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/manager/employees
 * Strict confidential data isolation: never exposes Aadhaar, PAN, bank accounts, or salary rates.
 */
router.get('/employees', async (req, res, next) => {
  try {
    const manager = await getManagerProfile(req.auth!.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const { start, end } = getMonthBoundsKolkata();

    const employees = await prisma.employeeProfile.findMany({
      where: {
        reportingManagerId: manager.id,
        user: { deletedAt: null },
      },
      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        phoneNumber: true,
        designation: true,
        department: true,
        dateOfJoining: true,
        user: { select: { email: true, accountStatus: true } },
        workLogs: {
          where: { workDate: { gte: start, lte: end } },
          select: { hoursWorked: true, approvalStatus: true },
        },
      },
      orderBy: { fullName: 'asc' },
    });

    res.json({
      employees: employees.map((emp) => ({
        id: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.user.email,
        phoneNumber: emp.phoneNumber || '',
        designation: emp.designation || 'Team Member',
        department: emp.department || manager.department,
        dateOfJoining: emp.dateOfJoining ? formatDateISO(emp.dateOfJoining) : '',
        accountStatus: emp.user.accountStatus,
        monthlyHours: sumDecimals(
          emp.workLogs
            .filter((w) => w.approvalStatus !== WorkLogApprovalStatus.DRAFT)
            .map((w) => w.hoursWorked)
        ).toFixed(2),
        pendingCount: emp.workLogs.filter(
          (w) => w.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL
        ).length,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/manager/work-logs
 */
router.get('/work-logs', async (req, res, next) => {
  try {
    const manager = await getManagerProfile(req.auth!.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const period = typeof req.query.period === 'string' ? req.query.period : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;

    let dateFilter: Prisma.DateTimeFilter | undefined;
    if ((from && to) || (month && /^\d{4}-\d{2}$/.test(month)) || period) {
      const { start, end } = resolveDateRange({ period, from, to, month });
      dateFilter = { gte: start, lte: end };
    }

    let statusWhere: Prisma.EnumWorkLogApprovalStatusFilter | WorkLogApprovalStatus = {
      not: WorkLogApprovalStatus.DRAFT,
    };
    if (status === 'APPROVED_ALL') {
      statusWhere = {
        in: [
          WorkLogApprovalStatus.MANAGER_APPROVED,
          WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL,
          WorkLogApprovalStatus.ADMIN_APPROVED,
        ],
      };
    } else if (status === 'REJECTED_ALL') {
      statusWhere = {
        in: [WorkLogApprovalStatus.MANAGER_REJECTED, WorkLogApprovalStatus.ADMIN_REJECTED],
      };
    } else if (status && Object.values(WorkLogApprovalStatus).includes(status as WorkLogApprovalStatus)) {
      statusWhere = status as WorkLogApprovalStatus;
    }

    const logs = await prisma.workLog.findMany({
      where: {
        reportingManagerId: manager.id,
        approvalStatus: statusWhere,
        ...(employeeId ? { employeeId } : {}),
        ...(dateFilter ? { workDate: dateFilter } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: true,
          },
        },
        history: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
      orderBy: [{ workDate: 'desc' }, { submittedAt: 'desc' }],
    });

    res.json({
      workLogs: logs.map((l) => ({
        ...l,
        workDate: formatDateISO(l.workDate),
        hoursWorked: Number(l.hoursWorked).toFixed(2),
        hasAttachment: Boolean(l.attachmentPath),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/manager/work-logs/:id/attachment
 */
router.get('/work-logs/:id/attachment', async (req, res, next) => {
  try {
    const manager = await getManagerProfile(req.auth!.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }
    const log = await prisma.workLog.findUnique({ where: { id: String(req.params.id) } });
    if (
      !log ||
      log.reportingManagerId !== manager.id ||
      !storedAttachmentExists(log.attachmentPath)
    ) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    sendStoredAttachment(res, log.attachmentPath!, log.attachmentName || 'worklog-attachment');
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/manager/work-logs/:id/approve
 * Moves PENDING_MANAGER_APPROVAL -> MANAGER_APPROVED and forwards to Admin Portal.
 */
router.post('/work-logs/:id/approve', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const manager = await getManagerProfile(auth.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const log = await prisma.workLog.findUnique({
      where: { id: req.params.id },
      include: { employee: { include: { user: { select: { id: true, email: true } } } } },
    });

    if (!log || log.reportingManagerId !== manager.id) {
      res.status(404).json({ error: 'Work log not found for your assigned team.' });
      return;
    }

    if (log.approvalStatus !== WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL) {
      res.status(409).json({ error: 'Only logs pending manager approval can be approved.' });
      return;
    }

    const remarks = String(req.body?.remarks || '').trim() || null;
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.workLog.update({
        where: { id: log.id },
        data: {
          approvalStatus: WorkLogApprovalStatus.MANAGER_APPROVED,
          managerApprovedAt: now,
          managerApprovedBy: auth.userId,
          managerRemarks: remarks,
          approvedAt: now,
          approvedBy: auth.userId,
          rejectionReason: null,
        },
      });

      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: 'APPROVED_BY_MANAGER',
          previousStatus: log.approvalStatus,
          newStatus: WorkLogApprovalStatus.MANAGER_APPROVED,
          performedBy: auth.userId,
          remarks,
        },
      });

      await createNotification({
        userId: log.employee.user.id,
        notificationType: 'WORK_LOG_MANAGER_APPROVED',
        title: 'Work Log Approved by Manager',
        message: `Your ${log.hoursWorked} hrs log on ${formatDateISO(log.workDate)} was approved by ${manager.fullName} and forwarded for final Admin approval.`,
        relatedRecordId: log.id,
        linkPath: '/employee/dashboard?tab=history',
        emailTo: log.employee.user.email,
        tx,
      });

      const admins = await tx.user.findMany({
        where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
        select: { id: true },
      });
      for (const admin of admins) {
        await createNotification({
          userId: admin.id,
          notificationType: 'WORK_LOG_PENDING_ADMIN_APPROVAL',
          title: 'Work Log Ready for Admin Final Approval',
          message: `${manager.fullName} approved ${log.hoursWorked} hrs for ${log.employee.fullName} (${formatDateISO(log.workDate)}). Review for final payroll approval.`,
          relatedRecordId: log.id,
          linkPath: '/admin/dashboard?tab=approvals',
          tx,
        });
      }

      await recordAuditLog({
        performedBy: auth.userId,
        action: 'WORK_LOG_MANAGER_APPROVED',
        entityType: 'WORK_LOG',
        entityId: log.id,
        newValue: { approvalStatus: 'MANAGER_APPROVED', workDate: formatDateISO(log.workDate), remarks },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Work log approved by manager and forwarded to Admin for final approval.' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/manager/work-logs/:id/reject
 */
router.post('/work-logs/:id/reject', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const manager = await getManagerProfile(auth.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      res.status(400).json({ error: 'A rejection reason (at least 5 characters) is required.' });
      return;
    }

    const log = await prisma.workLog.findUnique({
      where: { id: req.params.id },
      include: { employee: { include: { user: { select: { id: true, email: true } } } } },
    });

    if (!log || log.reportingManagerId !== manager.id) {
      res.status(404).json({ error: 'Work log not found for your assigned team.' });
      return;
    }

    if (log.approvalStatus !== WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL) {
      res.status(409).json({ error: 'Only logs pending manager approval can be rejected.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.workLog.update({
        where: { id: log.id },
        data: {
          approvalStatus: WorkLogApprovalStatus.MANAGER_REJECTED,
          rejectionReason: reason,
          managerRemarks: reason,
        },
      });

      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: 'REJECTED_BY_MANAGER',
          previousStatus: log.approvalStatus,
          newStatus: WorkLogApprovalStatus.MANAGER_REJECTED,
          performedBy: auth.userId,
          remarks: reason,
        },
      });

      await createNotification({
        userId: log.employee.user.id,
        notificationType: 'WORK_LOG_REJECTED',
        title: 'Work Log Rejected by Manager',
        message: `Your log for ${formatDateISO(log.workDate)} was rejected by ${manager.fullName}: "${reason}"`,
        relatedRecordId: log.id,
        linkPath: '/employee/dashboard?tab=worklogs',
        emailTo: log.employee.user.email,
        tx,
      });

      const admins = await tx.user.findMany({
        where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
        select: { id: true },
      });
      for (const admin of admins) {
        await createNotification({
          userId: admin.id,
          notificationType: 'WORK_LOG_REJECTED',
          title: 'Manager Rejected Work Log',
          message: `${manager.fullName} rejected ${log.employee.fullName}'s log (${formatDateISO(log.workDate)}).`,
          relatedRecordId: log.id,
          linkPath: '/admin/dashboard?tab=approvals',
          tx,
        });
      }

      await recordAuditLog({
        performedBy: auth.userId,
        action: 'WORK_LOG_MANAGER_REJECTED',
        entityType: 'WORK_LOG',
        entityId: log.id,
        newValue: { approvalStatus: 'MANAGER_REJECTED', reason },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Work log rejected with feedback sent to the employee.' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/manager/work-logs/:id/return-for-correction
 */
router.post('/work-logs/:id/return-for-correction', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const manager = await getManagerProfile(auth.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const reason = String(req.body?.remarks || req.body?.reason || '').trim();
    if (reason.length < 5) {
      res.status(400).json({ error: 'Correction instructions (at least 5 characters) are required.' });
      return;
    }

    const log = await prisma.workLog.findUnique({
      where: { id: req.params.id },
      include: { employee: { include: { user: { select: { id: true, email: true } } } } },
    });

    if (!log || log.reportingManagerId !== manager.id) {
      res.status(404).json({ error: 'Work log not found for your assigned team.' });
      return;
    }

    if (log.approvalStatus !== WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL) {
      res.status(409).json({
        error: 'Only logs pending manager approval can be returned for correction.',
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.workLog.update({
        where: { id: log.id },
        data: {
          approvalStatus: WorkLogApprovalStatus.RETURNED_FOR_CORRECTION,
          rejectionReason: reason,
          managerRemarks: reason,
        },
      });

      await tx.workLogHistory.create({
        data: {
          workLogId: log.id,
          action: 'RETURNED_FOR_CORRECTION',
          previousStatus: log.approvalStatus,
          newStatus: WorkLogApprovalStatus.RETURNED_FOR_CORRECTION,
          performedBy: auth.userId,
          remarks: reason,
        },
      });

      await createNotification({
        userId: log.employee.user.id,
        notificationType: 'WORK_LOG_RETURNED_FOR_CORRECTION',
        title: 'Work Log Returned for Correction',
        message: `${manager.fullName} returned your log for ${formatDateISO(log.workDate)}: "${reason}". Please edit and resubmit.`,
        relatedRecordId: log.id,
        linkPath: '/employee/dashboard?tab=worklogs',
        emailTo: log.employee.user.email,
        tx,
      });

      await recordAuditLog({
        performedBy: auth.userId,
        action: 'WORK_LOG_RETURNED_FOR_CORRECTION',
        entityType: 'WORK_LOG',
        entityId: log.id,
        newValue: { approvalStatus: 'RETURNED_FOR_CORRECTION', reason },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({ message: 'Work log returned to employee for correction and resubmission.' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/manager/work-logs/bulk-approve
 */
router.post('/work-logs/bulk-approve', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const manager = await getManagerProfile(auth.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const workLogIds = Array.isArray(req.body?.workLogIds)
      ? req.body.workLogIds.map(String)
      : [];

    if (workLogIds.length === 0) {
      res.status(400).json({ error: 'Select at least one pending work log to approve.' });
      return;
    }

    const logs = await prisma.workLog.findMany({
      where: {
        id: { in: workLogIds },
        reportingManagerId: manager.id,
        approvalStatus: WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL,
      },
      include: { employee: { include: { user: { select: { id: true } } } } },
    });

    if (logs.length === 0) {
      res.status(404).json({ error: 'No eligible pending work logs found for your team.' });
      return;
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const admins = await tx.user.findMany({
        where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
        select: { id: true },
      });

      for (const log of logs) {
        await tx.workLog.update({
          where: { id: log.id },
          data: {
            approvalStatus: WorkLogApprovalStatus.MANAGER_APPROVED,
            managerApprovedAt: now,
            managerApprovedBy: auth.userId,
            approvedAt: now,
            approvedBy: auth.userId,
            rejectionReason: null,
          },
        });

        await tx.workLogHistory.create({
          data: {
            workLogId: log.id,
            action: 'BULK_APPROVED_BY_MANAGER',
            previousStatus: log.approvalStatus,
            newStatus: WorkLogApprovalStatus.MANAGER_APPROVED,
            performedBy: auth.userId,
          },
        });

        await createNotification({
          userId: log.employee.user.id,
          notificationType: 'WORK_LOG_MANAGER_APPROVED',
          title: 'Work Log Approved by Manager',
          message: `Your ${log.hoursWorked} hrs log on ${formatDateISO(log.workDate)} was approved by ${manager.fullName} and forwarded for final Admin approval.`,
          relatedRecordId: log.id,
          linkPath: '/employee/dashboard?tab=history',
          tx,
        });
      }

      for (const admin of admins) {
        await createNotification({
          userId: admin.id,
          notificationType: 'WORK_LOG_PENDING_ADMIN_APPROVAL',
          title: `${logs.length} Work Log(s) Ready for Admin Approval`,
          message: `${manager.fullName} bulk-approved ${logs.length} work log(s). Review in Approval Monitoring.`,
          relatedRecordId: logs[0].id,
          linkPath: '/admin/dashboard?tab=approvals',
          tx,
        });
      }

      await recordAuditLog({
        performedBy: auth.userId,
        action: 'WORK_LOGS_MANAGER_BULK_APPROVED',
        entityType: 'WORK_LOG',
        entityId: logs.map((l) => l.id).join(','),
        newValue: { count: logs.length },
        ipAddress: req.ip,
        tx,
      });
    });

    res.json({
      approvedCount: logs.length,
      message: `${logs.length} work log(s) approved and forwarded to Admin.`,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/manager/reports
 */
router.get('/reports', async (req, res, next) => {
  try {
    const manager = await getManagerProfile(req.auth!.userId);
    if (!manager) {
      res.status(404).json({ error: 'Manager profile not found.' });
      return;
    }

    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const period = typeof req.query.period === 'string' ? req.query.period : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const { start, end } = resolveDateRange({ period, from, to, month });

    const logs = await prisma.workLog.findMany({
      where: {
        reportingManagerId: manager.id,
        workDate: { gte: start, lte: end },
        approvalStatus: { not: WorkLogApprovalStatus.DRAFT },
        ...(employeeId ? { employeeId } : {}),
      },
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, designation: true } },
      },
      orderBy: { workDate: 'asc' },
    });

    const summaryByEmployee = new Map<
      string,
      {
        employeeCode: string;
        fullName: string;
        designation: string;
        approvedHours: Prisma.Decimal[];
        pendingHours: Prisma.Decimal[];
        rejectedCount: number;
      }
    >();

    for (const log of logs) {
      const curr = summaryByEmployee.get(log.employee.id) ?? {
        employeeCode: log.employee.employeeCode,
        fullName: log.employee.fullName,
        designation: log.employee.designation || 'Team Member',
        approvedHours: [],
        pendingHours: [],
        rejectedCount: 0,
      };
      if (
        log.approvalStatus === WorkLogApprovalStatus.MANAGER_APPROVED ||
        log.approvalStatus === WorkLogApprovalStatus.PENDING_ADMIN_APPROVAL ||
        log.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
      ) {
        curr.approvedHours.push(log.hoursWorked);
      } else if (
        log.approvalStatus === WorkLogApprovalStatus.PENDING_MANAGER_APPROVAL ||
        log.approvalStatus === WorkLogApprovalStatus.RETURNED_FOR_CORRECTION
      ) {
        curr.pendingHours.push(log.hoursWorked);
      } else if (
        log.approvalStatus === WorkLogApprovalStatus.MANAGER_REJECTED ||
        log.approvalStatus === WorkLogApprovalStatus.ADMIN_REJECTED
      ) {
        curr.rejectedCount += 1;
      }
      summaryByEmployee.set(log.employee.id, curr);
    }

    res.json({
      period: { from: formatDateISO(start), to: formatDateISO(end) },
      teamSummary: Array.from(summaryByEmployee.values()).map((row) => ({
        employeeCode: row.employeeCode,
        fullName: row.fullName,
        designation: row.designation,
        approvedHours: sumDecimals(row.approvedHours).toFixed(2),
        pendingHours: sumDecimals(row.pendingHours).toFixed(2),
        rejectedCount: row.rejectedCount,
      })),
      rows: logs.map((l) => ({
        date: formatDateISO(l.workDate),
        employeeCode: l.employee.employeeCode,
        employeeName: l.employee.fullName,
        hoursWorked: Number(l.hoursWorked).toFixed(2),
        status: l.approvalStatus,
        projectName: l.projectName || '-',
        description: l.workDescription,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;

