import {
  PayrollStatus,
  Prisma,
  WorkLogApprovalStatus,
  WorkLogPaymentStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { formatDateISO, resolveDateRange } from '../utils/dates.js';
import { fromPaise, multiplyHoursAndRate, sumDecimals, toPaise } from '../utils/money.js';

export function findApplicableRate(
  rates: Array<{ hourlyRate: Prisma.Decimal; effectiveFrom: Date; effectiveTo: Date | null }>,
  workDate: Date
): Prisma.Decimal | null {
  const match = rates.find(
    (r) => r.effectiveFrom <= workDate && (!r.effectiveTo || r.effectiveTo >= workDate)
  );
  return match ? match.hourlyRate : null;
}

export interface FinanceFilterQuery {
  period?: string;
  from?: string;
  to?: string;
  month?: string;
  employeeId?: string;
  managerId?: string;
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
      user: { deletedAt: null },
      ...(query.employeeId ? { id: query.employeeId } : {}),
      ...(query.managerId ? { reportingManagerId: query.managerId } : {}),
    },
    include: {
      reportingManager: { select: { id: true, fullName: true } },
      salaryRates: { orderBy: { effectiveFrom: 'desc' } },
      clientBillingRates: { orderBy: { effectiveFrom: 'desc' } },
    },
    orderBy: { fullName: 'asc' },
  });

  const employeeIds = employees.map((e) => e.id);

  const [approvedLogs, clientPaymentsCashflow, clientBillingsInPeriod] = await Promise.all([
    prisma.workLog.findMany({
      where: {
        employeeId: { in: employeeIds.length > 0 ? employeeIds : ['__none__'] },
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
        employeeId: { in: employeeIds.length > 0 ? employeeIds : ['__none__'] },
        paymentDate: { gte: start, lte: end },
      },
      orderBy: { paymentDate: 'desc' },
    }),
    prisma.clientBillingRecord.findMany({
      where: {
        employeeId: { in: employeeIds.length > 0 ? employeeIds : ['__none__'] },
        periodStart: { lte: end },
        periodEnd: { gte: start },
      },
    }),
  ]);

  const logsByEmp = new Map<string, typeof approvedLogs>();
  for (const log of approvedLogs) {
    const arr = logsByEmp.get(log.employeeId) || [];
    arr.push(log);
    logsByEmp.set(log.employeeId, arr);
  }

  let companyRevenuePaise = 0n;
  let companySalaryExpensePaise = 0n;
  let companySalaryPaidPaise = 0n;
  let companyApprovedHours = 0;
  let companyBillableHours = 0;

  const employeeRows = employees.map((emp) => {
    const empLogs = logsByEmp.get(emp.id) || [];
    let empRevenuePaise = 0n;
    let empSalaryExpPaise = 0n;
    let empSalaryPaidPaise = 0n;
    let empApprovedHrs = new Prisma.Decimal(0);
    let empBillableHrs = new Prisma.Decimal(0);

    const payrollAllocations = new Map<
      string,
      { inRangePaise: bigint; grossPaise: bigint; netAdjPaise: bigint; isPaid: boolean }
    >();

    for (const l of empLogs) {
      empApprovedHrs = empApprovedHrs.add(l.hoursWorked);
      const billHrs = l.isBillable ? (l.billableHours ?? l.hoursWorked) : new Prisma.Decimal(0);
      empBillableHrs = empBillableHrs.add(billHrs);

      const salRate = findApplicableRate(emp.salaryRates, l.workDate);
      const salAmt =
        l.payrollItem?.calculatedAmount ??
        (salRate ? multiplyHoursAndRate(l.hoursWorked, salRate) : new Prisma.Decimal(0));
      const salPaise = toPaise(salAmt);
      empSalaryExpPaise += salPaise;

      const isPaid =
        l.paymentStatus === WorkLogPaymentStatus.PAID ||
        l.payrollItem?.payroll?.payrollStatus === PayrollStatus.PAID;
      if (isPaid) {
        empSalaryPaidPaise += salPaise;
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

      if (l.isBillable) {
        const billRate = findApplicableRate(emp.clientBillingRates, l.workDate);
        const revAmt =
          l.clientBillingItem?.billedAmount ??
          (billRate ? multiplyHoursAndRate(billHrs, billRate) : new Prisma.Decimal(0));
        empRevenuePaise += toPaise(revAmt);
      }
    }

    for (const alloc of payrollAllocations.values()) {
      if (alloc.netAdjPaise === 0n || alloc.grossPaise <= 0n) continue;
      const adjShare =
        alloc.inRangePaise >= alloc.grossPaise
          ? alloc.netAdjPaise
          : (alloc.netAdjPaise * alloc.inRangePaise) / alloc.grossPaise;
      empSalaryExpPaise += adjShare;
      if (alloc.isPaid) empSalaryPaidPaise += adjShare;
    }

    const empPendingPaise = empSalaryExpPaise > empSalaryPaidPaise ? empSalaryExpPaise - empSalaryPaidPaise : 0n;
    const empProfitPaise = empRevenuePaise - empSalaryExpPaise;

    companyRevenuePaise += empRevenuePaise;
    companySalaryExpensePaise += empSalaryExpPaise;
    companySalaryPaidPaise += empSalaryPaidPaise;
    companyApprovedHours += Number(empApprovedHrs);
    companyBillableHours += Number(empBillableHrs);

    const revNum = Number(fromPaise(empRevenuePaise).toFixed(2));
    const salExpNum = Number(fromPaise(empSalaryExpPaise).toFixed(2));
    const salPaidNum = Number(fromPaise(empSalaryPaidPaise).toFixed(2));
    const salPendingNum = Number(fromPaise(empPendingPaise).toFixed(2));
    const profitNum = Number((empProfitPaise < 0n ? -fromPaise(-empProfitPaise) : fromPaise(empProfitPaise)).toFixed(2));

    const currentSalaryRate = emp.salaryRates[0]?.hourlyRate ? Number(emp.salaryRates[0].hourlyRate) : null;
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
      managerName: emp.reportingManager?.fullName || 'Unassigned',
      approvedHours: Number(empApprovedHrs.toFixed(2)),
      billableHours: Number(empBillableHrs.toFixed(2)),
      salaryRate: currentSalaryRate,
      billingRate: currentBillingRate,
      hasBillingRateConfigured: emp.clientBillingRates.length > 0,
      totalRevenue: revNum,
      totalSalaryExpense: salExpNum,
      salaryPaid: salPaidNum,
      pendingSalary: salPendingNum,
      grossProfitOrLoss: profitNum,
      profitMarginPercent: marginPercent,
      paymentStatus: paymentStatusLabel,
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

  const logs = await prisma.workLog.findMany({
    where: {
      employeeId: emp.id,
      approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
      workDate: { gte: start, lte: end },
    },
    include: {
      payrollItem: {
        include: { payroll: { select: { payrollStatus: true } } },
      },
      clientBillingItem: true,
    },
    orderBy: { workDate: 'desc' },
  });

  let revPaise = 0n;
  let salExpPaise = 0n;
  let salPaidPaise = 0n;
  let approvedHrs = 0;

  const monthlyMap = new Map<
    string,
    { month: string; hours: number; revenuePaise: bigint; salaryPaise: bigint; paidPaise: bigint }
  >();

  const breakdown = logs.map((l) => {
    const workISO = formatDateISO(l.workDate);
    const mKey = workISO.slice(0, 7);
    const hrs = Number(l.hoursWorked);
    const billHrs = l.isBillable ? Number(l.billableHours ?? l.hoursWorked) : 0;

    const salRate =
      l.payrollItem?.applicableHourlyRate ?? findApplicableRate(emp.salaryRates, l.workDate);
    const salAmt =
      l.payrollItem?.calculatedAmount ??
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
    salExpPaise += sPaise;
    if (isPaid) salPaidPaise += sPaise;

    const mEntry = monthlyMap.get(mKey) ?? {
      month: mKey,
      hours: 0,
      revenuePaise: 0n,
      salaryPaise: 0n,
      paidPaise: 0n,
    };
    mEntry.hours = Number((mEntry.hours + hrs).toFixed(2));
    mEntry.revenuePaise += rPaise;
    mEntry.salaryPaise += sPaise;
    if (isPaid) mEntry.paidPaise += sPaise;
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

  const curSal = emp.salaryRates[0]?.hourlyRate ? Number(emp.salaryRates[0].hourlyRate) : null;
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

  return {
    employee: {
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      managerName: emp.reportingManager?.fullName || 'Unassigned',
    },
    period: { from: formatDateISO(start), to: formatDateISO(end) },
    currentSalaryRate: curSal,
    currentBillingRate: curBill,
    profitPerHour,
    summary: {
      totalApprovedHours: Number(approvedHrs.toFixed(2)),
      totalRevenue: revNum,
      totalSalaryExpense: salExpNum,
      totalSalaryPaid: salPaidNum,
      pendingSalary: pendingNum,
      grossProfitOrLoss: grossProfitNum,
      profitMarginPercent: revNum > 0 ? Number(((grossProfitNum / revNum) * 100).toFixed(2)) : null,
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
      hourlyRate: Number(r.hourlyRate),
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
