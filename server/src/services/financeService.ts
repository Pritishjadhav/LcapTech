import {
  LeaveRequestStatus,
  LeaveType,
  PayrollStatus,
  Prisma,
  SalaryType,
  WorkLogApprovalStatus,
  WorkLogPaymentStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { formatDateISO, resolveDateRange } from '../utils/dates.js';
import { fromPaise, multiplyHoursAndRate, sumDecimals, toPaise } from '../utils/money.js';

export interface SalaryRateRecord {
  id: string;
  salaryType: SalaryType;
  hourlyRate: Prisma.Decimal;
  annualSalary: Prisma.Decimal | null;
  monthlySalary: Prisma.Decimal | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

export function findApplicableRate(
  rates: Array<{ hourlyRate: Prisma.Decimal; effectiveFrom: Date; effectiveTo: Date | null }>,
  workDate: Date
): Prisma.Decimal | null {
  const match = rates.find(
    (r) => r.effectiveFrom <= workDate && (!r.effectiveTo || r.effectiveTo >= workDate)
  );
  return match ? match.hourlyRate : null;
}

export function findApplicableSalaryRateRecord(
  rates: SalaryRateRecord[],
  targetDate: Date
): SalaryRateRecord | null {
  const match = rates.find(
    (r) => r.effectiveFrom <= targetDate && (!r.effectiveTo || r.effectiveTo >= targetDate)
  );
  return match ?? null;
}

function addDaysUTC(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86400000);
}

function maxDate(a: Date, b: Date): Date {
  return a.getTime() >= b.getTime() ? a : b;
}

function minDate(a: Date, b: Date): Date {
  return a.getTime() <= b.getTime() ? a : b;
}

function countCalendarDaysInclusive(start: Date, end: Date): number {
  if (end.getTime() < start.getTime()) return 0;
  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
}

function proratePaiseByDays(amountPaise: bigint, numDays: number, denomDays: number): bigint {
  if (denomDays <= 0 || numDays <= 0) return 0n;
  if (numDays >= denomDays) return amountPaise;
  const negative = amountPaise < 0n;
  const abs = negative ? -amountPaise : amountPaise;
  const scaled = (abs * BigInt(numDays) + BigInt(Math.floor(denomDays / 2))) / BigInt(denomDays);
  return negative ? -scaled : scaled;
}

export interface UnpaidLeaveSlice {
  fromDate: Date;
  toDate: Date;
  totalDays: Prisma.Decimal;
}

/**
 * Computes fixed-annual salary payable over [start, end] month-by-month,
 * supporting joining-date proration and approved unpaid leave deductions.
 * Never deducts for working fewer hours under a fixed salary arrangement.
 */
export function computeFixedAnnualPayablePaise(params: {
  start: Date;
  end: Date;
  dateOfJoining: Date | null;
  salaryRates: SalaryRateRecord[];
  unpaidLeaves: UnpaidLeaveSlice[];
}): { payablePaise: bigint; unpaidLeaveDays: number; hasFixedInPeriod: boolean } {
  const { start, end, dateOfJoining, salaryRates, unpaidLeaves } = params;
  if (end.getTime() < start.getTime()) {
    return { payablePaise: 0n, unpaidLeaveDays: 0, hasFixedInPeriod: false };
  }

  let totalPaise = 0n;
  let totalUnpaidDays = 0;
  let hasFixedInPeriod = false;

  const startYear = start.getUTCFullYear();
  const startMonth = start.getUTCMonth();
  const endYear = end.getUTCFullYear();
  const endMonth = end.getUTCMonth();

  for (let y = startYear, m = startMonth; y < endYear || (y === endYear && m <= endMonth); ) {
    const monthStart = new Date(Date.UTC(y, m, 1));
    const monthEnd = new Date(Date.UTC(y, m + 1, 0));
    const daysInMonth = monthEnd.getUTCDate();

    const periodStartInMonth = maxDate(start, monthStart);
    const effStart = dateOfJoining ? maxDate(periodStartInMonth, dateOfJoining) : periodStartInMonth;
    const effEnd = minDate(end, monthEnd);

    if (effStart.getTime() <= effEnd.getTime()) {
      const rateBuckets = new Map<string, { monthlyPaise: bigint; eligibleDays: number }>();

      for (let d = new Date(effStart.getTime()); d.getTime() <= effEnd.getTime(); d = addDaysUTC(d, 1)) {
        const rateRec = findApplicableSalaryRateRecord(salaryRates, d);
        if (rateRec && rateRec.salaryType === SalaryType.FIXED_ANNUAL) {
          hasFixedInPeriod = true;
          const monthlyDecimal =
            rateRec.monthlySalary ??
            (rateRec.annualSalary ? rateRec.annualSalary.div(12) : new Prisma.Decimal(0));
          const monthlyPaise = toPaise(monthlyDecimal);
          const existing = rateBuckets.get(rateRec.id) ?? { monthlyPaise, eligibleDays: 0 };
          existing.eligibleDays += 1;
          rateBuckets.set(rateRec.id, existing);
        }
      }

      if (rateBuckets.size > 0) {
        let monthGrossPaise = 0n;
        let totalFixedDaysInMonth = 0;
        for (const bucket of rateBuckets.values()) {
          totalFixedDaysInMonth += bucket.eligibleDays;
          monthGrossPaise += proratePaiseByDays(bucket.monthlyPaise, bucket.eligibleDays, daysInMonth);
        }

        // Calculate approved unpaid leave days overlapping [effStart, effEnd]
        let unpaidDaysInMonth = 0;
        for (const lv of unpaidLeaves) {
          if (lv.toDate.getTime() < effStart.getTime() || lv.fromDate.getTime() > effEnd.getTime()) {
            continue;
          }
          const ovStart = maxDate(lv.fromDate, effStart);
          const ovEnd = minDate(lv.toDate, effEnd);
          const ovCalDays = countCalendarDaysInclusive(ovStart, ovEnd);
          const totalCalDays = countCalendarDaysInclusive(lv.fromDate, lv.toDate);
          if (ovCalDays > 0 && totalCalDays > 0) {
            const leaveDaysNum = Number(lv.totalDays);
            const sliceDays =
              ovCalDays >= totalCalDays
                ? leaveDaysNum
                : Number(((leaveDaysNum * ovCalDays) / totalCalDays).toFixed(2));
            unpaidDaysInMonth += sliceDays;
          }
        }

        if (unpaidDaysInMonth > 0 && totalFixedDaysInMonth > 0) {
          totalUnpaidDays += unpaidDaysInMonth;
          // Average daily rate across the fixed days in this month
          const unpaidHundredths = BigInt(Math.round(unpaidDaysInMonth * 100));
          const deductionPaise =
            (monthGrossPaise * unpaidHundredths + BigInt(totalFixedDaysInMonth * 50)) /
            BigInt(totalFixedDaysInMonth * 100);
          monthGrossPaise = monthGrossPaise > deductionPaise ? monthGrossPaise - deductionPaise : 0n;
        }

        totalPaise += monthGrossPaise;
      }
    }

    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }

  return {
    payablePaise: totalPaise,
    unpaidLeaveDays: Number(totalUnpaidDays.toFixed(2)),
    hasFixedInPeriod,
  };
}

export interface FinanceFilterQuery {
  period?: string;
  from?: string;
  to?: string;
  month?: string;
  employeeId?: string;
  managerId?: string;
  accountStatus?: string;
  profitFilter?: string;
  paymentStatus?: string;
  search?: string;
}

export async function computeCompanyFinanceOverview(query: FinanceFilterQuery) {
  const period = query.period || 'month';
  const { start, end } = resolveDateRange({
    period: query.from && query.to ? undefined : query.month ? undefined : period,
    from: query.from,
    to: query.to,
    month: query.month,
  });

  const employees = await prisma.employeeProfile.findMany({
    where: {
      user: {
        deletedAt: null,
        ...(query.accountStatus && query.accountStatus !== 'all'
          ? { accountStatus: query.accountStatus as never }
          : {}),
      },
      ...(query.employeeId ? { id: query.employeeId } : {}),
      ...(query.managerId ? { reportingManagerId: query.managerId } : {}),
    },
    include: {
      user: { select: { accountStatus: true } },
      reportingManager: { select: { id: true, fullName: true } },
      salaryRates: { orderBy: { effectiveFrom: 'desc' } },
      clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
    },
    orderBy: { fullName: 'asc' },
  });

  const employeeIds = employees.map((e) => e.id);
  const empFilterIds = employeeIds.length > 0 ? employeeIds : ['__none__'];

  const [
    approvedLogs,
    clientPaymentsCashflow,
    clientBillingsInPeriod,
    unpaidLeaves,
    payrollRecordsInRange,
    latestPayments,
  ] = await Promise.all([
    prisma.workLog.findMany({
      where: {
        employeeId: { in: empFilterIds },
        approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
        workDate: { gte: start, lte: end },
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
                netSalary: true,
                periodStart: true,
                periodEnd: true,
              },
            },
          },
        },
        clientBillingItem: true,
      },
      orderBy: { workDate: 'asc' },
    }),
    prisma.clientPayment.findMany({
      where: {
        employeeId: { in: empFilterIds },
        paymentDate: { gte: start, lte: end },
      },
      orderBy: { paymentDate: 'desc' },
    }),
    prisma.clientBillingRecord.findMany({
      where: {
        employeeId: { in: empFilterIds },
        periodStart: { lte: end },
        periodEnd: { gte: start },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: { in: empFilterIds },
        leaveType: LeaveType.UNPAID,
        status: LeaveRequestStatus.APPROVED,
        fromDate: { lte: end },
        toDate: { gte: start },
      },
      select: {
        employeeId: true,
        fromDate: true,
        toDate: true,
        totalDays: true,
      },
    }),
    prisma.payrollRecord.findMany({
      where: {
        employeeId: { in: empFilterIds },
        payrollStatus: { not: PayrollStatus.CANCELLED },
        periodStart: { lte: end },
        periodEnd: { gte: start },
      },
      include: {
        payment: { select: { amount: true, paymentDate: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.payment.findMany({
      where: {
        employeeId: { in: empFilterIds },
      },
      orderBy: { paymentDate: 'desc' },
      select: {
        employeeId: true,
        paymentDate: true,
      },
    }),
  ]);

  const logsByEmp = new Map<string, typeof approvedLogs>();
  for (const log of approvedLogs) {
    const arr = logsByEmp.get(log.employeeId) || [];
    arr.push(log);
    logsByEmp.set(log.employeeId, arr);
  }

  const leavesByEmp = new Map<string, UnpaidLeaveSlice[]>();
  for (const lv of unpaidLeaves) {
    const arr = leavesByEmp.get(lv.employeeId) || [];
    arr.push(lv);
    leavesByEmp.set(lv.employeeId, arr);
  }

  const payrollsByEmp = new Map<string, typeof payrollRecordsInRange>();
  for (const pr of payrollRecordsInRange) {
    const arr = payrollsByEmp.get(pr.employeeId) || [];
    arr.push(pr);
    payrollsByEmp.set(pr.employeeId, arr);
  }

  const lastPaymentDateByEmp = new Map<string, string>();
  for (const p of latestPayments) {
    if (!lastPaymentDateByEmp.has(p.employeeId)) {
      lastPaymentDateByEmp.set(p.employeeId, formatDateISO(p.paymentDate));
    }
  }

  let companyRevenuePaise = 0n;
  let companySalaryExpensePaise = 0n;
  let companySalaryPaidPaise = 0n;
  let companyApprovedHours = 0;
  let companyBillableHours = 0;
  let companyWorkingDays = 0;

  const employeeRows = employees.map((emp) => {
    const empLogs = logsByEmp.get(emp.id) || [];
    const empLeaves = leavesByEmp.get(emp.id) || [];
    const empPayrolls = payrollsByEmp.get(emp.id) || [];

    let empRevenuePaise = 0n;
    let empHourlySalaryPaise = 0n;
    let empSalaryPaidPaise = 0n;
    let empApprovedHrs = new Prisma.Decimal(0);
    let empBillableHrs = new Prisma.Decimal(0);
    const distinctWorkDates = new Set<string>();

    const payrollAllocations = new Map<
      string,
      { inRangePaise: bigint; grossPaise: bigint; netAdjPaise: bigint; isPaid: boolean }
    >();
    const countedPaidPayrollIds = new Set<string>();

    for (const l of empLogs) {
      distinctWorkDates.add(formatDateISO(l.workDate));
      empApprovedHrs = empApprovedHrs.add(l.hoursWorked);
      const billHrs = l.isBillable ? (l.billableHours ?? l.hoursWorked) : new Prisma.Decimal(0);
      empBillableHrs = empBillableHrs.add(billHrs);

      const salRateRec = findApplicableSalaryRateRecord(emp.salaryRates, l.workDate);
      const isFixedDay = salRateRec?.salaryType === SalaryType.FIXED_ANNUAL;

      if (!isFixedDay) {
        const salRate = salRateRec?.hourlyRate ?? null;
        const salAmt =
          l.payrollItem?.calculatedAmount ??
          (salRate ? multiplyHoursAndRate(l.hoursWorked, salRate) : new Prisma.Decimal(0));
        const salPaise = toPaise(salAmt);
        empHourlySalaryPaise += salPaise;

        const isPaid =
          l.paymentStatus === WorkLogPaymentStatus.PAID ||
          l.payrollItem?.payroll?.payrollStatus === PayrollStatus.PAID;
        if (isPaid) {
          empSalaryPaidPaise += salPaise;
          if (l.payrollItem?.payroll?.id) {
            countedPaidPayrollIds.add(l.payrollItem.payroll.id);
          }
        }
      }

      const pr = l.payrollItem?.payroll;
      if (pr && l.payrollItem && !isFixedDay) {
        const cur = payrollAllocations.get(pr.id) ?? {
          inRangePaise: 0n,
          grossPaise: toPaise(pr.grossSalary),
          netAdjPaise: toPaise(pr.bonus) - toPaise(pr.deductions),
          isPaid: pr.payrollStatus === PayrollStatus.PAID,
        };
        cur.inRangePaise += toPaise(l.payrollItem.calculatedAmount);
        payrollAllocations.set(pr.id, cur);
      }

      if (l.isBillable) {
        const billRate = findApplicableRate(emp.clientBillingRates, l.workDate);
        const revAmt =
          l.clientBillingItem?.billedAmount ??
          (billRate ? multiplyHoursAndRate(billHrs, billRate) : new Prisma.Decimal(0));
        empRevenuePaise += toPaise(revAmt);
      }
    }

    // Fixed annual salary calculation over [start, end]
    const fixedCalc = computeFixedAnnualPayablePaise({
      start,
      end,
      dateOfJoining: emp.dateOfJoining,
      salaryRates: emp.salaryRates,
      unpaidLeaves: empLeaves,
    });

    let empSalaryExpPaise = empHourlySalaryPaise + fixedCalc.payablePaise;

    // Allocate adjustments from work-log-linked payroll records
    for (const alloc of payrollAllocations.values()) {
      if (alloc.netAdjPaise === 0n || alloc.grossPaise <= 0n) continue;
      const adjShare =
        alloc.inRangePaise >= alloc.grossPaise
          ? alloc.netAdjPaise
          : (alloc.netAdjPaise * alloc.inRangePaise) / alloc.grossPaise;
      empSalaryExpPaise += adjShare;
      if (alloc.isPaid) empSalaryPaidPaise += adjShare;
    }

    // Allocate fixed/manual payroll records (no payrollItems) and their paid amounts
    for (const pr of empPayrolls) {
      if (countedPaidPayrollIds.has(pr.id)) continue;
      const totalDays = countCalendarDaysInclusive(pr.periodStart, pr.periodEnd);
      const ovStart = maxDate(pr.periodStart, start);
      const ovEnd = minDate(pr.periodEnd, end);
      const ovDays = countCalendarDaysInclusive(ovStart, ovEnd);
      if (ovDays <= 0 || totalDays <= 0) continue;

      if (pr._count.items === 0) {
        const adjPaise = toPaise(pr.bonus) - toPaise(pr.deductions);
        empSalaryExpPaise += proratePaiseByDays(adjPaise, ovDays, totalDays);
        if (pr.payrollStatus === PayrollStatus.PAID) {
          const paidAmt = pr.payment?.amount ?? pr.netSalary;
          empSalaryPaidPaise += proratePaiseByDays(toPaise(paidAmt), ovDays, totalDays);
        }
      } else if (fixedCalc.hasFixedInPeriod && pr.payrollStatus === PayrollStatus.PAID) {
        const paidAmt = pr.payment?.amount ?? pr.netSalary;
        empSalaryPaidPaise += proratePaiseByDays(toPaise(paidAmt), ovDays, totalDays);
      }
    }

    if (empSalaryExpPaise < 0n) empSalaryExpPaise = 0n;

    const empPendingPaise = empSalaryExpPaise > empSalaryPaidPaise ? empSalaryExpPaise - empSalaryPaidPaise : 0n;
    const empProfitPaise = empRevenuePaise - empSalaryExpPaise;

    companyRevenuePaise += empRevenuePaise;
    companySalaryExpensePaise += empSalaryExpPaise;
    companySalaryPaidPaise += empSalaryPaidPaise;
    companyApprovedHours += Number(empApprovedHrs);
    companyBillableHours += Number(empBillableHrs);
    companyWorkingDays += distinctWorkDates.size;

    const revNum = Number(fromPaise(empRevenuePaise).toFixed(2));
    const salExpNum = Number(fromPaise(empSalaryExpPaise).toFixed(2));
    const salPaidNum = Number(fromPaise(empSalaryPaidPaise).toFixed(2));
    const salPendingNum = Number(fromPaise(empPendingPaise).toFixed(2));
    const profitNum = Number((empProfitPaise < 0n ? -fromPaise(-empProfitPaise) : fromPaise(empProfitPaise)).toFixed(2));

    const activeRateRec = emp.salaryRates[0] ?? null;
    const currentSalaryType = activeRateRec?.salaryType ?? SalaryType.HOURLY;
    const currentSalaryRate =
      currentSalaryType === SalaryType.HOURLY && activeRateRec?.hourlyRate
        ? Number(activeRateRec.hourlyRate)
        : null;
    const annualPayableSalary =
      currentSalaryType === SalaryType.FIXED_ANNUAL && activeRateRec?.annualSalary
        ? Number(activeRateRec.annualSalary)
        : null;
    const monthlyPayableSalary =
      currentSalaryType === SalaryType.FIXED_ANNUAL
        ? activeRateRec?.monthlySalary
          ? Number(activeRateRec.monthlySalary)
          : annualPayableSalary !== null
            ? Number((annualPayableSalary / 12).toFixed(2))
            : null
        : null;

    const currentBillingRate = emp.clientBillingRates[0]?.hourlyRate
      ? Number(emp.clientBillingRates[0].hourlyRate)
      : null;

    const marginPercent =
      revNum > 0 ? Number(((profitNum / revNum) * 100).toFixed(2)) : null;

    const paymentStatusLabel =
      salExpNum <= 0
        ? 'NO_EXPENSE'
        : salPendingNum <= 0
          ? 'PAID'
          : salPaidNum > 0
            ? 'PARTIAL'
            : 'UNPAID';

    return {
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      accountStatus: emp.user.accountStatus,
      dateOfJoining: emp.dateOfJoining ? formatDateISO(emp.dateOfJoining) : null,
      managerName: emp.reportingManager?.fullName || 'Unassigned',
      salaryType: currentSalaryType,
      approvedHours: Number(empApprovedHrs.toFixed(2)),
      workingDays: distinctWorkDates.size,
      billableHours: Number(empBillableHrs.toFixed(2)),
      salaryRate: currentSalaryRate,
      annualPayableSalary,
      monthlyPayableSalary,
      billingRate: currentBillingRate,
      hasBillingRateConfigured: emp.clientBillingRates.length > 0,
      totalRevenue: revNum,
      totalSalaryExpense: salExpNum,
      salaryPaid: salPaidNum,
      pendingSalary: salPendingNum,
      grossProfitOrLoss: profitNum,
      profitMarginPercent: marginPercent,
      paymentStatus: paymentStatusLabel,
      lastPaymentDate: lastPaymentDateByEmp.get(emp.id) ?? null,
    };
  });

  // Apply search / profit / payment status filters on employeeRows
  const searchLower = (query.search || '').trim().toLowerCase();
  const filteredRows = employeeRows.filter((row) => {
    if (
      searchLower &&
      !row.fullName.toLowerCase().includes(searchLower) &&
      !row.employeeCode.toLowerCase().includes(searchLower) &&
      !row.managerName.toLowerCase().includes(searchLower)
    ) {
      return false;
    }
    if (query.profitFilter === 'profitable' && row.grossProfitOrLoss <= 0) return false;
    if (query.profitFilter === 'loss' && row.grossProfitOrLoss >= 0) return false;
    if (query.profitFilter === 'breakeven' && row.grossProfitOrLoss !== 0) return false;
    if (query.paymentStatus && query.paymentStatus !== 'all') {
      if (row.paymentStatus.toLowerCase() !== query.paymentStatus.toLowerCase()) return false;
    }
    return true;
  });

  const companyPendingPaise =
    companySalaryExpensePaise > companySalaryPaidPaise
      ? companySalaryExpensePaise - companySalaryPaidPaise
      : 0n;
  const companyGrossProfitPaise = companyRevenuePaise - companySalaryExpensePaise;

  const totalRevenueNum = Number(fromPaise(companyRevenuePaise).toFixed(2));
  const totalSalaryExpNum = Number(fromPaise(companySalaryExpensePaise).toFixed(2));
  const totalSalaryPaidNum = Number(fromPaise(companySalaryPaidPaise).toFixed(2));
  const totalPendingSalaryNum = Number(fromPaise(companyPendingPaise).toFixed(2));
  const grossProfitOrLossNum = Number(
    (companyGrossProfitPaise < 0n
      ? -fromPaise(-companyGrossProfitPaise)
      : fromPaise(companyGrossProfitPaise)
    ).toFixed(2)
  );
  const overallMarginPercent =
    totalRevenueNum > 0 ? Number(((grossProfitOrLossNum / totalRevenueNum) * 100).toFixed(2)) : null;

  const totalClientPaymentsReceived = Number(
    sumDecimals(clientPaymentsCashflow.map((p) => p.amountReceived)).toFixed(2)
  );
  const billedOutstanding = Number(
    sumDecimals(clientBillingsInPeriod.map((b) => b.outstandingAmount)).toFixed(2)
  );
  const outstandingClientPayments = Math.max(
    billedOutstanding,
    Number(Math.max(0, totalRevenueNum - totalClientPaymentsReceived).toFixed(2))
  );

  return {
    period: { from: formatDateISO(start), to: formatDateISO(end) },
    summary: {
      totalRevenueEarned: totalRevenueNum,
      totalSalaryExpense: totalSalaryExpNum,
      totalSalaryPaid: totalSalaryPaidNum,
      totalPendingSalary: totalPendingSalaryNum,
      grossProfitOrLoss: grossProfitOrLossNum,
      totalGrossProfit: grossProfitOrLossNum > 0 ? grossProfitOrLossNum : 0,
      totalGrossLoss: grossProfitOrLossNum < 0 ? Math.abs(grossProfitOrLossNum) : 0,
      overallProfitMarginPercent: overallMarginPercent,
      totalApprovedHours: Number(companyApprovedHours.toFixed(2)),
      totalWorkingDays: companyWorkingDays,
      totalBillableHours: Number(companyBillableHours.toFixed(2)),
      totalClientPaymentsReceived,
      outstandingClientPayments,
    },
    employees: filteredRows,
  };
}

export async function computeEmployeeFinancialDetail(
  employeeId: string,
  query: { period?: string; from?: string; to?: string; month?: string }
) {
  const emp = await prisma.employeeProfile.findUnique({
    where: { id: employeeId },
    include: {
      user: { select: { accountStatus: true } },
      reportingManager: { select: { id: true, fullName: true } },
      salaryRates: { orderBy: { effectiveFrom: 'desc' } },
      clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
    },
  });
  if (!emp) {
    throw Object.assign(new Error('Employee not found.'), { statusCode: 404 });
  }

  const period = query.period || 'month';
  const { start, end } = resolveDateRange({
    period: query.from && query.to ? undefined : query.month ? undefined : period,
    from: query.from,
    to: query.to,
    month: query.month,
  });

  const [logs, unpaidLeaves, payrollRecordsInRange, latestPayment] = await Promise.all([
    prisma.workLog.findMany({
      where: {
        employeeId: emp.id,
        approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
        workDate: { gte: start, lte: end },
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
                netSalary: true,
                periodStart: true,
                periodEnd: true,
              },
            },
          },
        },
        clientBillingItem: true,
      },
      orderBy: { workDate: 'desc' },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: emp.id,
        leaveType: LeaveType.UNPAID,
        status: LeaveRequestStatus.APPROVED,
        fromDate: { lte: end },
        toDate: { gte: start },
      },
      select: {
        fromDate: true,
        toDate: true,
        totalDays: true,
      },
    }),
    prisma.payrollRecord.findMany({
      where: {
        employeeId: emp.id,
        payrollStatus: { not: PayrollStatus.CANCELLED },
        periodStart: { lte: end },
        periodEnd: { gte: start },
      },
      include: {
        payment: { select: { amount: true, paymentDate: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.payment.findFirst({
      where: { employeeId: emp.id },
      orderBy: { paymentDate: 'desc' },
      select: { paymentDate: true },
    }),
  ]);

  let revPaise = 0n;
  let hourlySalPaise = 0n;
  let salPaidPaise = 0n;
  let approvedHrs = 0;
  let billableHrsTotal = 0;
  const distinctWorkDates = new Set<string>();
  const countedPaidPayrollIds = new Set<string>();
  const payrollAllocations = new Map<
    string,
    { inRangePaise: bigint; grossPaise: bigint; netAdjPaise: bigint; isPaid: boolean }
  >();

  const monthlyMap = new Map<
    string,
    { month: string; hours: number; days: Set<string>; revenuePaise: bigint; salaryPaise: bigint; paidPaise: bigint }
  >();

  const breakdown = logs.map((l) => {
    const workISO = formatDateISO(l.workDate);
    distinctWorkDates.add(workISO);
    const mKey = workISO.slice(0, 7);
    const hrs = Number(l.hoursWorked);
    const billHrs = l.isBillable ? Number(l.billableHours ?? l.hoursWorked) : 0;
    billableHrsTotal += billHrs;

    const salRateRec = findApplicableSalaryRateRecord(emp.salaryRates, l.workDate);
    const isFixedDay = salRateRec?.salaryType === SalaryType.FIXED_ANNUAL;

    const salRate = isFixedDay
      ? null
      : l.payrollItem?.applicableHourlyRate ?? salRateRec?.hourlyRate ?? null;
    const salAmt = isFixedDay
      ? new Prisma.Decimal(0)
      : l.payrollItem?.calculatedAmount ??
        (salRate ? multiplyHoursAndRate(l.hoursWorked, salRate) : new Prisma.Decimal(0));
    const sPaise = toPaise(salAmt);

    const isPaid =
      l.paymentStatus === WorkLogPaymentStatus.PAID ||
      l.payrollItem?.payroll?.payrollStatus === PayrollStatus.PAID;

    const billRate = l.isBillable
      ? l.clientBillingItem?.applicableBillingRate ??
        findApplicableRate(emp.clientBillingRates, l.workDate)
      : null;
    const revAmt = l.isBillable
      ? l.clientBillingItem?.billedAmount ??
        (billRate ? multiplyHoursAndRate(billHrs, billRate) : new Prisma.Decimal(0))
      : new Prisma.Decimal(0);
    const rPaise = toPaise(revAmt);

    approvedHrs += hrs;
    revPaise += rPaise;
    if (!isFixedDay) {
      hourlySalPaise += sPaise;
      if (isPaid) {
        salPaidPaise += sPaise;
        if (l.payrollItem?.payroll?.id) {
          countedPaidPayrollIds.add(l.payrollItem.payroll.id);
        }
      }
      const pr = l.payrollItem?.payroll;
      if (pr && l.payrollItem) {
        const cur = payrollAllocations.get(pr.id) ?? {
          inRangePaise: 0n,
          grossPaise: toPaise(pr.grossSalary),
          netAdjPaise: toPaise(pr.bonus) - toPaise(pr.deductions),
          isPaid: pr.payrollStatus === PayrollStatus.PAID,
        };
        cur.inRangePaise += toPaise(l.payrollItem.calculatedAmount);
        payrollAllocations.set(pr.id, cur);
      }
    }

    const mEntry = monthlyMap.get(mKey) ?? {
      month: mKey,
      hours: 0,
      days: new Set<string>(),
      revenuePaise: 0n,
      salaryPaise: 0n,
      paidPaise: 0n,
    };
    mEntry.hours = Number((mEntry.hours + hrs).toFixed(2));
    mEntry.days.add(workISO);
    mEntry.revenuePaise += rPaise;
    mEntry.salaryPaise += sPaise;
    if (isPaid && !isFixedDay) mEntry.paidPaise += sPaise;
    monthlyMap.set(mKey, mEntry);

    const profitPaise = rPaise - sPaise;
    const profitNum = Number(
      (profitPaise < 0n ? -fromPaise(-profitPaise) : fromPaise(profitPaise)).toFixed(2)
    );

    return {
      id: l.id,
      workDate: workISO,
      workDescription: l.workDescription,
      approvedHours: Number(hrs.toFixed(2)),
      billableHours: Number(billHrs.toFixed(2)),
      salaryRate: salRate ? Number(salRate) : null,
      billingRate: billRate ? Number(billRate) : null,
      revenue: Number(revAmt.toFixed(2)),
      salaryExpense: Number(salAmt.toFixed(2)),
      grossProfitOrLoss: profitNum,
      paymentStatus: isPaid ? 'PAID' : 'UNPAID',
    };
  });

  // Fixed annual salary calculation over [start, end]
  const fixedCalc = computeFixedAnnualPayablePaise({
    start,
    end,
    dateOfJoining: emp.dateOfJoining,
    salaryRates: emp.salaryRates,
    unpaidLeaves,
  });

  let salExpPaise = hourlySalPaise + fixedCalc.payablePaise;
  let totalAdjustmentPaise = 0n;

  for (const alloc of payrollAllocations.values()) {
    if (alloc.netAdjPaise === 0n || alloc.grossPaise <= 0n) continue;
    const adjShare =
      alloc.inRangePaise >= alloc.grossPaise
        ? alloc.netAdjPaise
        : (alloc.netAdjPaise * alloc.inRangePaise) / alloc.grossPaise;
    salExpPaise += adjShare;
    totalAdjustmentPaise += adjShare;
    if (alloc.isPaid) salPaidPaise += adjShare;
  }

  for (const pr of payrollRecordsInRange) {
    if (countedPaidPayrollIds.has(pr.id)) continue;
    const totalDays = countCalendarDaysInclusive(pr.periodStart, pr.periodEnd);
    const ovStart = maxDate(pr.periodStart, start);
    const ovEnd = minDate(pr.periodEnd, end);
    const ovDays = countCalendarDaysInclusive(ovStart, ovEnd);
    if (ovDays <= 0 || totalDays <= 0) continue;

    if (pr._count.items === 0) {
      const adjPaise = toPaise(pr.bonus) - toPaise(pr.deductions);
      const adjSlice = proratePaiseByDays(adjPaise, ovDays, totalDays);
      salExpPaise += adjSlice;
      totalAdjustmentPaise += adjSlice;
      if (pr.payrollStatus === PayrollStatus.PAID) {
        const paidAmt = pr.payment?.amount ?? pr.netSalary;
        salPaidPaise += proratePaiseByDays(toPaise(paidAmt), ovDays, totalDays);
      }
    } else if (fixedCalc.hasFixedInPeriod && pr.payrollStatus === PayrollStatus.PAID) {
      const paidAmt = pr.payment?.amount ?? pr.netSalary;
      salPaidPaise += proratePaiseByDays(toPaise(paidAmt), ovDays, totalDays);
    }
  }

  if (salExpPaise < 0n) salExpPaise = 0n;

  const activeRateRec = emp.salaryRates[0] ?? null;
  const currentSalaryType = activeRateRec?.salaryType ?? SalaryType.HOURLY;
  const curSal =
    currentSalaryType === SalaryType.HOURLY && activeRateRec?.hourlyRate
      ? Number(activeRateRec.hourlyRate)
      : null;
  const annualPayableSalary =
    currentSalaryType === SalaryType.FIXED_ANNUAL && activeRateRec?.annualSalary
      ? Number(activeRateRec.annualSalary)
      : null;
  const monthlyPayableSalary =
    currentSalaryType === SalaryType.FIXED_ANNUAL
      ? activeRateRec?.monthlySalary
        ? Number(activeRateRec.monthlySalary)
        : annualPayableSalary !== null
          ? Number((annualPayableSalary / 12).toFixed(2))
          : null
      : null;

  const curBill = emp.clientBillingRates[0]?.hourlyRate
    ? Number(emp.clientBillingRates[0].hourlyRate)
    : null;
  const profitPerHour =
    curSal !== null && curBill !== null ? Number((curBill - curSal).toFixed(2)) : null;

  const revNum = Number(fromPaise(revPaise).toFixed(2));
  const salExpNum = Number(fromPaise(salExpPaise).toFixed(2));
  const salPaidNum = Number(fromPaise(salPaidPaise).toFixed(2));
  const pendingNum = Number(
    fromPaise(salExpPaise > salPaidPaise ? salExpPaise - salPaidPaise : 0n).toFixed(2)
  );
  const grossProfitPaise = revPaise - salExpPaise;
  const grossProfitNum = Number(
    (grossProfitPaise < 0n
      ? -fromPaise(-grossProfitPaise)
      : fromPaise(grossProfitPaise)
    ).toFixed(2)
  );
  const adjustmentNum = Number(
    (totalAdjustmentPaise < 0n
      ? -fromPaise(-totalAdjustmentPaise)
      : fromPaise(totalAdjustmentPaise)
    ).toFixed(2)
  );

  const paymentStatusLabel =
    salExpNum <= 0
      ? 'NO_EXPENSE'
      : pendingNum <= 0
        ? 'PAID'
        : salPaidNum > 0
          ? 'PARTIAL'
          : 'UNPAID';

  return {
    employee: {
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      accountStatus: emp.user.accountStatus,
      dateOfJoining: emp.dateOfJoining ? formatDateISO(emp.dateOfJoining) : null,
      department: emp.department || null,
      designation: emp.designation || null,
      managerName: emp.reportingManager?.fullName || 'Unassigned',
    },
    period: { from: formatDateISO(start), to: formatDateISO(end) },
    salaryType: currentSalaryType,
    currentSalaryRate: curSal,
    annualPayableSalary,
    monthlyPayableSalary,
    currentBillingRate: curBill,
    profitPerHour,
    paymentStatus: paymentStatusLabel,
    lastPaymentDate: latestPayment ? formatDateISO(latestPayment.paymentDate) : null,
    summary: {
      totalApprovedHours: Number(approvedHrs.toFixed(2)),
      totalWorkingDays: distinctWorkDates.size,
      totalBillableHours: Number(billableHrsTotal.toFixed(2)),
      totalRevenue: revNum,
      annualPayableSalary,
      monthlyPayableSalary,
      totalSalaryExpense: salExpNum,
      totalSalaryPaid: salPaidNum,
      pendingSalary: pendingNum,
      grossProfitOrLoss: grossProfitNum,
      profitMarginPercent: revNum > 0 ? Number(((grossProfitNum / revNum) * 100).toFixed(2)) : null,
      unpaidLeaveDays: fixedCalc.unpaidLeaveDays,
      salaryAdjustment: adjustmentNum,
    },
    monthlyHistory: Array.from(monthlyMap.values())
      .sort((a, b) => b.month.localeCompare(a.month))
      .map((m) => {
        const mRev = Number(fromPaise(m.revenuePaise).toFixed(2));
        const mSal = Number(fromPaise(m.salaryPaise).toFixed(2));
        const mPaid = Number(fromPaise(m.paidPaise).toFixed(2));
        const mProf = Number((mRev - mSal).toFixed(2));
        return {
          month: m.month,
          hours: m.hours,
          workingDays: m.days.size,
          revenue: mRev,
          salaryExpense: mSal,
          salaryPaid: mPaid,
          grossProfitOrLoss: mProf,
          marginPercent: mRev > 0 ? Number(((mProf / mRev) * 100).toFixed(2)) : null,
        };
      }),
    breakdown,
    salaryRateHistory: emp.salaryRates.map((r) => ({
      id: r.id,
      salaryType: r.salaryType,
      hourlyRate: Number(r.hourlyRate),
      annualSalary: r.annualSalary ? Number(r.annualSalary) : null,
      monthlySalary: r.monthlySalary ? Number(r.monthlySalary) : null,
      effectiveFrom: formatDateISO(r.effectiveFrom),
      effectiveTo: r.effectiveTo ? formatDateISO(r.effectiveTo) : null,
    })),
    billingRateHistory: emp.clientBillingRates.map((r) => ({
      id: r.id,
      hourlyRate: Number(r.hourlyRate),
      effectiveFrom: formatDateISO(r.effectiveFrom),
      effectiveTo: r.effectiveTo ? formatDateISO(r.effectiveTo) : null,
    })),
  };
}
