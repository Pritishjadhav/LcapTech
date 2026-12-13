import {
  AccountStatus,
  LeaveDurationType,
  LeaveRequestStatus,
  LeaveTransactionType,
  LeaveType,
  Prisma,
  Role,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import {
  formatDateISO,
  getMonthBoundsKolkata,
  getTodayKolkataISO,
  parseDateISO,
} from '../utils/dates.js';
import { createNotification } from './notifications.js';
import { recordAuditLog } from './audit.js';

export type PrismaClientOrTx = Prisma.TransactionClient | typeof prisma;

export interface LeaveBalanceSummary {
  period: { from: string; to: string };
  hasConfiguration: boolean;
  config: {
    monthlyPaidAllowance: number;
    monthlyUnpaidAllowance: number;
    additionalLeaves: number;
    carryForwardEnabled: boolean;
    carryForwardLimit: number;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    remarks: string | null;
  };
  paid: {
    allocated: number;
    additional: number;
    carryForward: number;
    totalAllocated: number;
    approvedTaken: number;
    pending: number;
    available: number;
    reservable: number;
  };
  unpaid: {
    allocated: number;
    approvedTaken: number;
    pending: number;
    available: number;
  };
  totalAllocated: number;
  approvedLeavesTaken: number;
  availableLeaves: number;
  pendingLeaveRequestsCount: number;
  pendingLeaveDays: number;
}

/**
 * Computes working days and per-month breakdown between fromISO and toISO in Asia/Kolkata.
 * Excludes Sundays (or configured holidays in SystemSetting LEAVE_HOLIDAYS).
 */
export async function computeLeaveDaysAndBreakdown(
  fromISO: string,
  toISO: string,
  durationType: LeaveDurationType,
  db: PrismaClientOrTx = prisma
): Promise<{ totalDays: number; monthlyBreakdown: Record<string, number>; dates: string[] }> {
  const start = parseDateISO(fromISO);
  const end = parseDateISO(toISO);
  if (start > end) {
    throw Object.assign(new Error('From Date cannot be after To Date.'), { statusCode: 400 });
  }

  if (durationType === LeaveDurationType.HALF_DAY && fromISO !== toISO) {
    throw Object.assign(
      new Error('Half Day leave can only be applied for a single date (From Date = To Date).'),
      { statusCode: 400 }
    );
  }

  const holidaySetting = await db.systemSetting.findUnique({
    where: { key: 'LEAVE_HOLIDAYS' },
  });
  let holidaySet = new Set<string>();
  if (holidaySetting?.value) {
    try {
      const arr = JSON.parse(holidaySetting.value);
      if (Array.isArray(arr)) {
        holidaySet = new Set(arr.filter((x) => typeof x === 'string'));
      }
    } catch {
      // Ignore malformed setting
    }
  }

  const dates: string[] = [];
  const monthlyBreakdown: Record<string, number> = {};
  const cursor = new Date(start.getTime());

  while (cursor <= end) {
    const iso = formatDateISO(cursor);
    const dayOfWeek = cursor.getUTCDay(); // 0 = Sunday
    const isWorkingDay = dayOfWeek !== 0 && !holidaySet.has(iso);

    if (isWorkingDay) {
      dates.push(iso);
      const mKey = iso.slice(0, 7);
      const inc = durationType === LeaveDurationType.HALF_DAY ? 0.5 : 1;
      monthlyBreakdown[mKey] = Number(((monthlyBreakdown[mKey] || 0) + inc).toFixed(2));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  if (dates.length === 0) {
    throw Object.assign(
      new Error('Selected date range contains no working days (Sundays/holidays excluded).'),
      { statusCode: 400 }
    );
  }

  const totalDays =
    durationType === LeaveDurationType.HALF_DAY
      ? 0.5
      : Number(dates.length.toFixed(2));

  return { totalDays, monthlyBreakdown, dates };
}

function enumerateMonthKeys(start: Date, end: Date): string[] {
  const keys: string[] = [];
  const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  while (cur <= endMonth) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
    keys.push(`${y}-${m}`);
    cur.setUTCMonth(cur.getUTCMonth() + 1);
  }
  return keys;
}

function getDaysForMonthInRequest(
  req: {
    fromDate: Date;
    toDate: Date;
    totalDays: Prisma.Decimal;
    monthlyBreakdown: Prisma.JsonValue | null;
  },
  targetMonths: Set<string>
): number {
  if (req.monthlyBreakdown && typeof req.monthlyBreakdown === 'object' && !Array.isArray(req.monthlyBreakdown)) {
    let sum = 0;
    for (const [mKey, val] of Object.entries(req.monthlyBreakdown as Record<string, unknown>)) {
      if (targetMonths.has(mKey)) {
        sum += Number(val || 0);
      }
    }
    return Number(sum.toFixed(2));
  }
  return Number(req.totalDays);
}

/**
 * Computes accurate leave balance for an employee over a given period [start, end].
 */
export async function computeEmployeeLeaveBalance(
  employeeId: string,
  range: { start: Date; end: Date },
  db: PrismaClientOrTx = prisma
): Promise<LeaveBalanceSummary> {
  const startISO = formatDateISO(range.start);
  const endISO = formatDateISO(range.end);
  const monthKeys = enumerateMonthKeys(range.start, range.end);
  const monthSet = new Set(monthKeys);

  const [config, monthlyAllocs, requests] = await Promise.all([
    db.employeeLeaveConfig.findUnique({ where: { employeeId } }),
    db.monthlyLeaveAllocation.findMany({
      where: {
        employeeId,
        effectiveFrom: { lte: range.end },
        effectiveTo: { gte: range.start },
      },
      orderBy: { createdAt: 'desc' },
    }),
    db.leaveRequest.findMany({
      where: {
        employeeId,
        fromDate: { lte: range.end },
        toDate: { gte: range.start },
      },
    }),
  ]);

  // Calculate allocated leaves across each month in range
  let paidAllocated = 0;
  let unpaidAllocated = 0;
  let additional = 0;
  let carryForward = 0;

  for (const mKey of monthKeys) {
    const [y, m] = mKey.split('-').map(Number);
    const mBounds = getMonthBoundsKolkata(y, m);
    const customAlloc = monthlyAllocs.find(
      (a) =>
        a.monthKey === mKey ||
        (a.effectiveFrom <= mBounds.end && a.effectiveTo >= mBounds.start)
    );

    if (customAlloc) {
      paidAllocated += Number(customAlloc.paidAllowance);
      unpaidAllocated += Number(customAlloc.unpaidAllowance);
      additional += Number(customAlloc.additionalLeaves);
      carryForward += Number(customAlloc.carryForwardLeaves);
    } else if (config) {
      const cfgStart = config.effectiveFrom;
      const cfgEnd = config.effectiveTo;
      const activeInMonth =
        cfgStart <= mBounds.end && (!cfgEnd || cfgEnd >= mBounds.start);
      if (activeInMonth) {
        paidAllocated += Number(config.monthlyPaidAllowance);
        unpaidAllocated += Number(config.monthlyUnpaidAllowance);
        // Additional leaves on base config apply once for the active window
      }
    }
  }

  if (config && monthlyAllocs.length === 0) {
    additional += Number(config.additionalLeaves);
  }

  // Automatic carry-forward from previous month if enabled on config & not overridden
  if (config?.carryForwardEnabled && Number(config.carryForwardLimit) > 0 && monthKeys.length === 1) {
    const [y, m] = monthKeys[0].split('-').map(Number);
    const prevY = m === 1 ? y - 1 : y;
    const prevM = m === 1 ? 12 : m - 1;
    const prevKey = `${prevY}-${String(prevM).padStart(2, '0')}`;
    const prevBounds = getMonthBoundsKolkata(prevY, prevM);

    const hasExplicitCarry = monthlyAllocs.some(
      (a) => a.monthKey === monthKeys[0] && Number(a.carryForwardLeaves) > 0
    );
    if (!hasExplicitCarry && config.effectiveFrom <= prevBounds.end) {
      const prevApprovedPaid = await db.leaveRequest.findMany({
        where: {
          employeeId,
          leaveType: LeaveType.PAID,
          status: LeaveRequestStatus.APPROVED,
          fromDate: { lte: prevBounds.end },
          toDate: { gte: prevBounds.start },
        },
      });
      const prevUsed = prevApprovedPaid.reduce(
        (acc, r) => acc + getDaysForMonthInRequest(r, new Set([prevKey])),
        0
      );
      const prevUnused = Math.max(0, Number(config.monthlyPaidAllowance) - prevUsed);
      carryForward += Math.min(Number(config.carryForwardLimit), prevUnused);
    }
  }

  let paidApproved = 0;
  let paidPending = 0;
  let unpaidApproved = 0;
  let unpaidPending = 0;
  let pendingCount = 0;

  for (const r of requests) {
    const days = getDaysForMonthInRequest(r, monthSet);
    if (days <= 0) continue;

    if (r.status === LeaveRequestStatus.APPROVED) {
      if (r.leaveType === LeaveType.PAID) paidApproved += days;
      else unpaidApproved += days;
    } else if (
      r.status === LeaveRequestStatus.PENDING_ADMIN_APPROVAL ||
      r.status === LeaveRequestStatus.PENDING_MANAGER_APPROVAL
    ) {
      pendingCount += 1;
      if (r.leaveType === LeaveType.PAID) paidPending += days;
      else unpaidPending += days;
    }
  }

  const totalPaidAllocated = Number((paidAllocated + additional + carryForward).toFixed(2));
  const paidAvailable = Math.max(0, Number((totalPaidAllocated - paidApproved).toFixed(2)));
  const paidReservable = Math.max(0, Number((paidAvailable - paidPending).toFixed(2)));

  const unpaidAllocRounded = Number(unpaidAllocated.toFixed(2));
  const unpaidAvailable = Math.max(0, Number((unpaidAllocRounded - unpaidApproved).toFixed(2)));

  const totalAllocated = Number((totalPaidAllocated + unpaidAllocRounded).toFixed(2));
  const approvedLeavesTaken = Number((paidApproved + unpaidApproved).toFixed(2));
  const availableLeaves = Number((paidAvailable + unpaidAvailable).toFixed(2));
  const pendingLeaveDays = Number((paidPending + unpaidPending).toFixed(2));

  return {
    period: { from: startISO, to: endISO },
    hasConfiguration: Boolean(config || monthlyAllocs.length > 0),
    config: {
      monthlyPaidAllowance: Number(config?.monthlyPaidAllowance ?? 0),
      monthlyUnpaidAllowance: Number(config?.monthlyUnpaidAllowance ?? 0),
      additionalLeaves: Number(config?.additionalLeaves ?? 0),
      carryForwardEnabled: Boolean(config?.carryForwardEnabled),
      carryForwardLimit: Number(config?.carryForwardLimit ?? 0),
      effectiveFrom: config?.effectiveFrom ? formatDateISO(config.effectiveFrom) : null,
      effectiveTo: config?.effectiveTo ? formatDateISO(config.effectiveTo) : null,
      remarks: config?.remarks ?? null,
    },
    paid: {
      allocated: Number(paidAllocated.toFixed(2)),
      additional: Number(additional.toFixed(2)),
      carryForward: Number(carryForward.toFixed(2)),
      totalAllocated: totalPaidAllocated,
      approvedTaken: Number(paidApproved.toFixed(2)),
      pending: Number(paidPending.toFixed(2)),
      available: paidAvailable,
      reservable: paidReservable,
    },
    unpaid: {
      allocated: unpaidAllocRounded,
      approvedTaken: Number(unpaidApproved.toFixed(2)),
      pending: Number(unpaidPending.toFixed(2)),
      available: unpaidAvailable,
    },
    totalAllocated,
    approvedLeavesTaken,
    availableLeaves,
    pendingLeaveRequestsCount: pendingCount,
    pendingLeaveDays,
  };
}

/**
 * Validates that a leave request has sufficient monthly balance across all months it spans.
 */
export async function validateLeaveBalanceForBreakdown(
  employeeId: string,
  leaveType: LeaveType,
  monthlyBreakdown: Record<string, number>,
  options: { includePendingInCheck: boolean; excludeRequestId?: string },
  db: PrismaClientOrTx = prisma
): Promise<void> {
  for (const [mKey, requestedDays] of Object.entries(monthlyBreakdown)) {
    const [y, m] = mKey.split('-').map(Number);
    const bounds = getMonthBoundsKolkata(y, m);
    const summary = await computeEmployeeLeaveBalance(employeeId, bounds, db);

    if (!summary.hasConfiguration) {
      throw Object.assign(
        new Error(`Leave allowance is not configured for ${mKey}. Please contact Admin.`),
        { statusCode: 400 }
      );
    }

    if (leaveType === LeaveType.PAID) {
      let availableForCheck = options.includePendingInCheck
        ? summary.paid.reservable
        : summary.paid.available;

      if (options.excludeRequestId) {
        const existing = await db.leaveRequest.findUnique({
          where: { id: options.excludeRequestId },
        });
        if (
          existing &&
          (existing.status === LeaveRequestStatus.PENDING_ADMIN_APPROVAL ||
            existing.status === LeaveRequestStatus.PENDING_MANAGER_APPROVAL) &&
          existing.leaveType === LeaveType.PAID &&
          options.includePendingInCheck
        ) {
          availableForCheck += getDaysForMonthInRequest(existing, new Set([mKey]));
        }
      }

      if (requestedDays > availableForCheck + 0.001) {
        throw Object.assign(
          new Error(
            `Insufficient Paid Leave balance for ${mKey}. Requested: ${requestedDays} day(s), Available: ${availableForCheck.toFixed(2)} day(s).`
          ),
          { statusCode: 400 }
        );
      }
    } else {
      const unpaidLimit = summary.unpaid.allocated;
      const usedOrPending = options.includePendingInCheck
        ? summary.unpaid.approvedTaken + summary.unpaid.pending
        : summary.unpaid.approvedTaken;
      const remainingUnpaid = Math.max(0, Number((unpaidLimit - usedOrPending).toFixed(2)));

      if (unpaidLimit <= 0) {
        throw Object.assign(
          new Error(`Unpaid leave allowance is not enabled (0 days configured) for ${mKey}.`),
          { statusCode: 400 }
        );
      }
      if (requestedDays > remainingUnpaid + 0.001) {
        throw Object.assign(
          new Error(
            `Insufficient Unpaid Leave allowance for ${mKey}. Requested: ${requestedDays} day(s), Available: ${remainingUnpaid.toFixed(2)} day(s).`
          ),
          { statusCode: 400 }
        );
      }
    }
  }
}

export async function notifyActiveAdmins(
  params: {
    notificationType: string;
    title: string;
    message: string;
    relatedRecordId?: string;
    linkPath?: string;
    metadata?: Prisma.InputJsonValue | null;
  },
  tx: PrismaClientOrTx = prisma
) {
  const admins = await tx.user.findMany({
    where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE, deletedAt: null },
    select: { id: true },
  });
  for (const admin of admins) {
    await createNotification({
      userId: admin.id,
      notificationType: params.notificationType,
      title: params.title,
      message: params.message,
      relatedRecordId: params.relatedRecordId,
      linkPath: params.linkPath || '/admin/dashboard?tab=leaves',
      metadata: params.metadata,
      tx,
    });
  }
}

export async function approveLeaveRequestByAdmin(params: {
  leaveRequestId: string;
  adminUserId: string;
  remarks?: string;
  allowOverride?: boolean;
  ipAddress?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const reqRecord = await tx.leaveRequest.findUnique({
      where: { id: params.leaveRequestId },
      include: {
        employee: { include: { user: { select: { id: true, email: true } } } },
      },
    });

    if (!reqRecord) {
      throw Object.assign(new Error('Leave request not found.'), { statusCode: 404 });
    }
    if (
      reqRecord.status !== LeaveRequestStatus.PENDING_ADMIN_APPROVAL &&
      reqRecord.status !== LeaveRequestStatus.PENDING_MANAGER_APPROVAL
    ) {
      throw Object.assign(new Error('This leave request has already been processed.'), {
        statusCode: 409,
      });
    }

    const breakdown =
      (reqRecord.monthlyBreakdown as Record<string, number> | null) || {
        [formatDateISO(reqRecord.fromDate).slice(0, 7)]: Number(reqRecord.totalDays),
      };

    if (!params.allowOverride) {
      await validateLeaveBalanceForBreakdown(
        reqRecord.employeeId,
        reqRecord.leaveType,
        breakdown,
        { includePendingInCheck: false },
        tx
      );
    }

    const updated = await tx.leaveRequest.update({
      where: { id: reqRecord.id },
      data: {
        status: LeaveRequestStatus.APPROVED,
        adminDecisionAt: new Date(),
        adminDecisionBy: params.adminUserId,
        adminRemarks: params.remarks || null,
      },
    });

    for (const [mKey, days] of Object.entries(breakdown)) {
      const [y, m] = mKey.split('-').map(Number);
      const afterSummary = await computeEmployeeLeaveBalance(
        reqRecord.employeeId,
        getMonthBoundsKolkata(y, m),
        tx
      );
      const balAfter =
        reqRecord.leaveType === LeaveType.PAID
          ? afterSummary.paid.available
          : afterSummary.unpaid.available;

      await tx.leaveBalanceTransaction.create({
        data: {
          employeeId: reqRecord.employeeId,
          leaveRequestId: reqRecord.id,
          monthKey: mKey,
          leaveType: reqRecord.leaveType,
          transactionType: LeaveTransactionType.DEDUCTION,
          days: new Prisma.Decimal(days.toFixed(2)),
          balanceAfter: new Prisma.Decimal(balAfter.toFixed(2)),
          remarks: `Admin approved ${reqRecord.leaveType} leave (${formatDateISO(reqRecord.fromDate)} to ${formatDateISO(reqRecord.toDate)})`,
          performedBy: params.adminUserId,
        },
      });
    }

    await tx.leaveApprovalHistory.create({
      data: {
        leaveRequestId: reqRecord.id,
        action: 'APPROVED',
        previousStatus: reqRecord.status,
        newStatus: LeaveRequestStatus.APPROVED,
        performedBy: params.adminUserId,
        remarks: params.remarks || 'Approved by Admin',
      },
    });

    const rangeLabel = `${formatDateISO(reqRecord.fromDate)} to ${formatDateISO(reqRecord.toDate)}`;
    await createNotification({
      userId: reqRecord.employee.user.id,
      notificationType: 'LEAVE_APPROVED',
      title: 'Leave Request Approved',
      message: `Your ${reqRecord.leaveType} leave request for ${rangeLabel} (${Number(reqRecord.totalDays)} day(s)) was approved by Admin.${params.remarks ? ` Remarks: ${params.remarks}` : ''}`,
      relatedRecordId: reqRecord.id,
      linkPath: '/employee/dashboard?tab=leaves',
      emailTo: reqRecord.employee.user.email,
      tx,
    });

    await recordAuditLog({
      performedBy: params.adminUserId,
      action: 'LEAVE_APPROVED_BY_ADMIN',
      entityType: 'LEAVE_REQUEST',
      entityId: reqRecord.id,
      previousValue: { status: reqRecord.status },
      newValue: {
        status: LeaveRequestStatus.APPROVED,
        totalDays: Number(reqRecord.totalDays),
        allowOverride: Boolean(params.allowOverride),
      },
      ipAddress: params.ipAddress,
      tx,
    });

    return updated;
  });
}

export async function rejectLeaveRequestByAdmin(params: {
  leaveRequestId: string;
  adminUserId: string;
  reason: string;
  ipAddress?: string;
}) {
  if (!params.reason.trim()) {
    throw Object.assign(new Error('A rejection reason is required.'), { statusCode: 400 });
  }

  return prisma.$transaction(async (tx) => {
    const reqRecord = await tx.leaveRequest.findUnique({
      where: { id: params.leaveRequestId },
      include: {
        employee: { include: { user: { select: { id: true, email: true } } } },
      },
    });

    if (!reqRecord) {
      throw Object.assign(new Error('Leave request not found.'), { statusCode: 404 });
    }
    if (
      reqRecord.status !== LeaveRequestStatus.PENDING_ADMIN_APPROVAL &&
      reqRecord.status !== LeaveRequestStatus.PENDING_MANAGER_APPROVAL
    ) {
      throw Object.assign(new Error('This leave request has already been processed.'), {
        statusCode: 409,
      });
    }

    const updated = await tx.leaveRequest.update({
      where: { id: reqRecord.id },
      data: {
        status: LeaveRequestStatus.REJECTED,
        adminDecisionAt: new Date(),
        adminDecisionBy: params.adminUserId,
        rejectionReason: params.reason.trim(),
      },
    });

    await tx.leaveApprovalHistory.create({
      data: {
        leaveRequestId: reqRecord.id,
        action: 'REJECTED',
        previousStatus: reqRecord.status,
        newStatus: LeaveRequestStatus.REJECTED,
        performedBy: params.adminUserId,
        remarks: params.reason.trim(),
      },
    });

    const rangeLabel = `${formatDateISO(reqRecord.fromDate)} to ${formatDateISO(reqRecord.toDate)}`;
    await createNotification({
      userId: reqRecord.employee.user.id,
      notificationType: 'LEAVE_REJECTED',
      title: 'Leave Request Rejected',
      message: `Your ${reqRecord.leaveType} leave request for ${rangeLabel} was rejected by Admin. Reason: ${params.reason.trim()}`,
      relatedRecordId: reqRecord.id,
      linkPath: '/employee/dashboard?tab=leaves',
      emailTo: reqRecord.employee.user.email,
      tx,
    });

    await recordAuditLog({
      performedBy: params.adminUserId,
      action: 'LEAVE_REJECTED_BY_ADMIN',
      entityType: 'LEAVE_REQUEST',
      entityId: reqRecord.id,
      previousValue: { status: reqRecord.status },
      newValue: { status: LeaveRequestStatus.REJECTED, reason: params.reason.trim() },
      ipAddress: params.ipAddress,
      tx,
    });

    return updated;
  });
}

export async function adjustEmployeeLeaveBalanceByAdmin(params: {
  employeeId: string;
  monthKey: string;
  leaveType: LeaveType;
  deltaDays: number;
  remarks: string;
  adminUserId: string;
  ipAddress?: string;
}) {
  const [y, m] = params.monthKey.split('-').map(Number);
  const bounds = getMonthBoundsKolkata(y, m);

  return prisma.$transaction(async (tx) => {
    const emp = await tx.employeeProfile.findUnique({
      where: { id: params.employeeId },
      include: {
        user: { select: { id: true, email: true } },
        leaveConfig: true,
      },
    });
    if (!emp) {
      throw Object.assign(new Error('Employee not found.'), { statusCode: 404 });
    }

    const existingAlloc = await tx.monthlyLeaveAllocation.findFirst({
      where: { employeeId: emp.id, monthKey: params.monthKey },
    });

    const basePaid = existingAlloc
      ? Number(existingAlloc.paidAllowance)
      : Number(emp.leaveConfig?.monthlyPaidAllowance ?? 0);
    const baseUnpaid = existingAlloc
      ? Number(existingAlloc.unpaidAllowance)
      : Number(emp.leaveConfig?.monthlyUnpaidAllowance ?? 0);
    const baseAdditional = existingAlloc
      ? Number(existingAlloc.additionalLeaves)
      : Number(emp.leaveConfig?.additionalLeaves ?? 0);

    const newPaid =
      params.leaveType === LeaveType.PAID
        ? Math.max(0, Number((basePaid + params.deltaDays).toFixed(2)))
        : basePaid;
    const newUnpaid =
      params.leaveType === LeaveType.UNPAID
        ? Math.max(0, Number((baseUnpaid + params.deltaDays).toFixed(2)))
        : baseUnpaid;

    if (existingAlloc) {
      await tx.monthlyLeaveAllocation.update({
        where: { id: existingAlloc.id },
        data: {
          paidAllowance: new Prisma.Decimal(newPaid.toFixed(2)),
          unpaidAllowance: new Prisma.Decimal(newUnpaid.toFixed(2)),
          remarks: params.remarks,
          configuredBy: params.adminUserId,
        },
      });
    } else {
      await tx.monthlyLeaveAllocation.create({
        data: {
          employeeId: emp.id,
          monthKey: params.monthKey,
          effectiveFrom: bounds.start,
          effectiveTo: bounds.end,
          paidAllowance: new Prisma.Decimal(newPaid.toFixed(2)),
          unpaidAllowance: new Prisma.Decimal(newUnpaid.toFixed(2)),
          additionalLeaves: new Prisma.Decimal(baseAdditional.toFixed(2)),
          carryForwardLeaves: new Prisma.Decimal(0),
          remarks: params.remarks,
          configuredBy: params.adminUserId,
        },
      });
    }

    const after = await computeEmployeeLeaveBalance(emp.id, bounds, tx);
    const balAfter =
      params.leaveType === LeaveType.PAID ? after.paid.available : after.unpaid.available;

    await tx.leaveBalanceTransaction.create({
      data: {
        employeeId: emp.id,
        monthKey: params.monthKey,
        leaveType: params.leaveType,
        transactionType: LeaveTransactionType.ADJUSTMENT,
        days: new Prisma.Decimal(params.deltaDays.toFixed(2)),
        balanceAfter: new Prisma.Decimal(balAfter.toFixed(2)),
        remarks: params.remarks,
        performedBy: params.adminUserId,
      },
    });

    await createNotification({
      userId: emp.user.id,
      notificationType: 'LEAVE_ALLOWANCE_UPDATED',
      title: 'Leave Balance Adjusted by Admin',
      message: `Admin adjusted your ${params.leaveType} leave balance for ${params.monthKey} by ${params.deltaDays > 0 ? `+${params.deltaDays}` : params.deltaDays} day(s). Reason: ${params.remarks}`,
      linkPath: '/employee/dashboard?tab=leaves',
      emailTo: emp.user.email,
      tx,
    });

    await recordAuditLog({
      performedBy: params.adminUserId,
      action: 'LEAVE_BALANCE_ADJUSTED',
      entityType: 'EMPLOYEE_PROFILE',
      entityId: emp.id,
      newValue: {
        monthKey: params.monthKey,
        leaveType: params.leaveType,
        deltaDays: params.deltaDays,
        balanceAfter: balAfter,
        remarks: params.remarks,
      },
      ipAddress: params.ipAddress,
      tx,
    });

    return after;
  });
}

export function getDefaultKolkataMonthBounds() {
  const today = getTodayKolkataISO();
  const [y, m] = today.split('-').map(Number);
  return getMonthBoundsKolkata(y, m);
}
