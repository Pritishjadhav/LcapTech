import { LeaveRequestStatus, LeaveType, Prisma, WorkLogApprovalStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { decryptField, maskAccountNumber, maskIdentifier, maskPan } from '../utils/crypto.js';
import { formatDateISO, parseDateISO } from '../utils/dates.js';
import { fromPaise, multiplyHoursAndRate, toPaise } from '../utils/money.js';
import { findApplicableRate } from './financeService.js';

export interface SalarySlipSnapshot {
  slipNumber: string;
  verificationToken: string;
  salaryMonth: number;
  salaryYear: number;
  monthLabel: string;
  periodStart: string;
  periodEnd: string;
  company: {
    name: string;
    tagline: string;
    address: string;
    email: string;
    phone: string;
  };
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    department: string;
    employmentType: string;
    dateOfJoining: string;
    mobileNumber: string;
    uanNumber: string;
    pfNumber: string;
    panNumber: string;
    esicNumber: string;
  };
  attendance: {
    totalCalendarDays: number;
    presentDays: number;
    paidHolidays: number;
    weeklyOffs: number;
    absentDays: number;
    paidLeaves: number;
    unpaidLeaves: number;
    totalSubmittedHours: number;
    approvedWorkingHours: number;
    overtimeHours: number;
    wagesPerDay: number | null;
    hourlySalaryRate: number;
  };
  bank: {
    accountHolderName: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    branchName: string;
  };
  earnings: {
    basicPlusDa: number;
    hra: number;
    washingAllowance: number;
    separateDa: number;
    daIncludedInBasic: boolean;
    overtimeAmount: number;
    miscAllowance: number;
    otherEarnings: number;
    totalEarnings: number;
    lateCutting: number;
    adjustedGrossEarnings: number;
  };
  deductions: {
    providentFund: number;
    professionalTax: number;
    esic: number;
    mlwf: number;
    salaryAdvanceRecovery: number;
    lateCutting: number;
    insurance: number;
    tds: number;
    otherDeductions: number;
    totalDeductions: number;
  };
  advance: {
    advanceAmount: number;
    recoveredThisPeriod: number;
    remainingBalance: number;
    applicableBalanceDate: string;
  };
  summary: {
    grossEarnings: number;
    totalDeductions: number;
    netPayableSalary: number;
    amountPaid: number;
    outstandingBalance: number;
  };
  payment: {
    paymentDate: string | null;
    paymentMethod: string | null;
    transactionReference: string | null;
    paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  };
  adjustmentReason: string | null;
  generatedAtISO: string;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function resolveComponentAmount(
  value: Prisma.Decimal | number | null | undefined,
  type: string | null | undefined,
  baseAmount: number
): number {
  const num = Number(value || 0);
  if (num <= 0) return 0;
  if (type === 'PERCENT') {
    return round2((baseAmount * num) / 100);
  }
  return round2(num);
}

function countSundaysInRange(start: Date, end: Date): number {
  let count = 0;
  const cursor = new Date(start.getTime());
  while (cursor <= end) {
    if (cursor.getUTCDay() === 0) count++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

function getInclusiveDays(start: Date, end: Date): number {
  const diff = end.getTime() - start.getTime();
  return Math.max(1, Math.floor(diff / 86400000) + 1);
}

export interface CalculateSalarySlipInput {
  employeeId: string;
  month: number;
  year: number;
  fromDate?: string;
  toDate?: string;
  overtimeHours?: number;
  adjustmentEarnings?: number;
  adjustmentDeductions?: number;
  lateCuttingOverride?: number;
  adjustmentReason?: string;
  slipNumber?: string;
  verificationToken?: string;
}

export async function calculateSalarySlipPreview(
  input: CalculateSalarySlipInput
): Promise<SalarySlipSnapshot> {
  const month = Math.min(12, Math.max(1, Math.floor(input.month)));
  const year = Math.min(2100, Math.max(2000, Math.floor(input.year)));

  const defaultStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const defaultEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const periodStartStr = input.fromDate || defaultStart;
  const periodEndStr = input.toDate || defaultEnd;
  const periodStart = parseDateISO(periodStartStr);
  const periodEnd = parseDateISO(periodEndStr);

  if (periodStart > periodEnd) {
    throw Object.assign(new Error('From Date cannot be after To Date.'), { statusCode: 400 });
  }

  const emp = await prisma.employeeProfile.findUnique({
    where: { id: input.employeeId },
    include: {
      user: { select: { email: true, deletedAt: true } },
      bankDetails: true,
      salaryRates: { orderBy: { effectiveFrom: 'desc' } },
      salaryStructures: { orderBy: { effectiveFrom: 'desc' } },
    },
  });

  if (!emp || emp.user.deletedAt) {
    throw Object.assign(new Error('Employee not found.'), { statusCode: 404 });
  }

  const [workLogs, approvedLeaves] = await Promise.all([
    prisma.workLog.findMany({
      where: {
        employeeId: emp.id,
        workDate: { gte: periodStart, lte: periodEnd },
      },
      orderBy: { workDate: 'asc' },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: emp.id,
        status: LeaveRequestStatus.APPROVED,
        fromDate: { lte: periodEnd },
        toDate: { gte: periodStart },
      },
    }),
  ]);

  const approvedLogs = workLogs.filter(
    (l) => l.approvalStatus === WorkLogApprovalStatus.ADMIN_APPROVED
  );
  const submittedLogs = workLogs.filter(
    (l) =>
      l.approvalStatus !== WorkLogApprovalStatus.DRAFT &&
      l.approvalStatus !== WorkLogApprovalStatus.MANAGER_REJECTED &&
      l.approvalStatus !== WorkLogApprovalStatus.ADMIN_REJECTED
  );

  // Unique qualifying work dates for Present Days (never count multiple logs on same date twice)
  const uniqueWorkDates = new Set(approvedLogs.map((l) => formatDateISO(l.workDate)));
  const presentDays = uniqueWorkDates.size;

  const totalCalendarDays = getInclusiveDays(periodStart, periodEnd);
  const weeklyOffs = countSundaysInRange(periodStart, periodEnd);
  const paidHolidays = 0;
  const absentDays = 0; // Never treat weekends, holidays, missing logs, or approved leaves as absence

  let paidLeaves = 0;
  let unpaidLeaves = 0;
  for (const lv of approvedLeaves) {
    const overlapStart = lv.fromDate > periodStart ? lv.fromDate : periodStart;
    const overlapEnd = lv.toDate < periodEnd ? lv.toDate : periodEnd;
    if (overlapStart <= overlapEnd) {
      const days = lv.durationType === 'HALF_DAY' ? 0.5 : getInclusiveDays(overlapStart, overlapEnd);
      if (lv.leaveType === LeaveType.PAID) {
        paidLeaves += days;
      } else {
        unpaidLeaves += days;
      }
    }
  }

  const totalSubmittedHours = round2(
    submittedLogs.reduce((acc, l) => acc + Number(l.hoursWorked), 0)
  );
  const approvedWorkingHours = round2(
    approvedLogs.reduce((acc, l) => acc + Number(l.hoursWorked), 0)
  );
  const overtimeHours = round2(Math.max(0, Number(input.overtimeHours || 0)));

  // Fixed-point hourly earnings using applicable salary rate per work date
  let hourlyEarningsPaise = 0n;
  for (const l of approvedLogs) {
    const rate = findApplicableRate(emp.salaryRates, l.workDate);
    if (rate) {
      hourlyEarningsPaise += toPaise(multiplyHoursAndRate(l.hoursWorked, rate));
    }
  }
  const hourlyEarnings = round2(Number(fromPaise(hourlyEarningsPaise)));
  const applicableCurrentRate =
    findApplicableRate(emp.salaryRates, periodEnd) ?? emp.salaryRates[0]?.hourlyRate ?? null;
  const hourlySalaryRate = applicableCurrentRate ? Number(applicableCurrentRate) : 0;

  // Applicable salary structure as of periodEnd
  const structure =
    emp.salaryStructures.find(
      (s) => s.effectiveFrom <= periodEnd && (!s.effectiveTo || s.effectiveTo >= periodEnd)
    ) ?? emp.salaryStructures[0] ?? null;

  // Compute earnings without double-counting hourly earnings or DA
  const configuredBasicPlusDa = structure
    ? resolveComponentAmount(structure.basicPlusDa, structure.basicPlusDaType, hourlyEarnings)
    : 0;
  const basicPlusDa = configuredBasicPlusDa > 0 ? configuredBasicPlusDa : hourlyEarnings;

  const hra = structure ? resolveComponentAmount(structure.hra, structure.hraType, basicPlusDa) : 0;
  const washingAllowance = structure
    ? resolveComponentAmount(structure.washingAllowance, structure.washingAllowanceType, basicPlusDa)
    : 0;
  const daIncludedInBasic = structure ? structure.daIncludedInBasic : true;
  const separateDa =
    structure && !daIncludedInBasic
      ? resolveComponentAmount(structure.separateDa, structure.separateDaType, basicPlusDa)
      : 0;
  const overtimeRate = structure ? Number(structure.overtimeRate) : 0;
  const overtimeAmount = round2(overtimeHours * overtimeRate);
  const miscAllowance = structure ? round2(Number(structure.miscAllowance)) : 0;
  const otherEarnings = round2(
    (structure ? Number(structure.otherEarnings) : 0) + Math.max(0, Number(input.adjustmentEarnings || 0))
  );

  const totalEarnings = round2(
    basicPlusDa + hra + washingAllowance + separateDa + overtimeAmount + miscAllowance + otherEarnings
  );
  const lateCutting = round2(
    Math.max(
      0,
      input.lateCuttingOverride !== undefined
        ? Number(input.lateCuttingOverride)
        : structure
          ? Number(structure.lateCutting)
          : 0
    )
  );
  const adjustedGrossEarnings = round2(Math.max(0, totalEarnings - lateCutting));

  // Deductions
  const providentFund = structure
    ? resolveComponentAmount(structure.pfContribution, structure.pfType, basicPlusDa)
    : 0;
  const professionalTax = structure ? round2(Number(structure.professionalTax)) : 0;
  const esic = structure
    ? resolveComponentAmount(structure.esicContribution, structure.esicType, adjustedGrossEarnings)
    : 0;
  const mlwf = structure ? round2(Number(structure.mlwfContribution)) : 0;
  const advanceAmount = structure ? round2(Number(structure.salaryAdvanceBalance)) : 0;
  const requestedAdvanceRecovery = structure
    ? round2(Number(structure.salaryAdvanceRecovery))
    : 0;
  const salaryAdvanceRecovery = round2(Math.min(advanceAmount, requestedAdvanceRecovery));
  const remainingAdvanceBalance = round2(Math.max(0, advanceAmount - salaryAdvanceRecovery));
  const insurance = structure ? round2(Number(structure.insuranceDeduction)) : 0;
  const tds = structure ? round2(Number(structure.tdsDeduction)) : 0;
  const otherDeductions = round2(
    (structure ? Number(structure.otherDeductions) : 0) +
      Math.max(0, Number(input.adjustmentDeductions || 0))
  );

  const totalDeductions = round2(
    providentFund +
      professionalTax +
      esic +
      mlwf +
      salaryAdvanceRecovery +
      lateCutting +
      insurance +
      tds +
      otherDeductions
  );
  const netPayableSalary = round2(Math.max(0, totalEarnings - totalDeductions));

  // Decrypt & mask statutory + bank identifiers (NEVER expose Aadhaar)
  const rawPan = decryptField(emp.encryptedPanNumber);
  const rawUan = decryptField(emp.encryptedUanNumber);
  const rawPf = decryptField(emp.encryptedPfNumber);
  const rawEsic = decryptField(emp.encryptedEsicNumber);
  const rawBankAcc = decryptField(emp.bankDetails?.encryptedAccountNumber);

  const slipNumber =
    input.slipNumber ||
    `LCAP-SLIP-${year}${String(month).padStart(2, '0')}-${emp.employeeCode.replace(/[^A-Z0-9]/gi, '').slice(-6)}`;

  return {
    slipNumber,
    verificationToken: input.verificationToken || '',
    salaryMonth: month,
    salaryYear: year,
    monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
    periodStart: periodStartStr,
    periodEnd: periodEndStr,
    company: {
      name: 'LCAPTECH',
      tagline: 'LOW-CODE. REAL IMPACT.',
      address: 'Office No 237, The Capital, Pune Solapur Road, Hadapsar, Pune 411028',
      email: 'info@lcaptech.com',
      phone: '+91 7507774878',
    },
    employee: {
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      designation: emp.designation || 'Not Provided',
      department: emp.department || 'Not Provided',
      employmentType: emp.employmentType || 'Full-Time',
      dateOfJoining: emp.dateOfJoining ? formatDateISO(emp.dateOfJoining) : 'Not Provided',
      mobileNumber: emp.phoneNumber || 'Not Provided',
      uanNumber: emp.uanNotApplicable
        ? 'Not Applicable'
        : rawUan
          ? maskIdentifier(rawUan, 4)
          : 'Not Provided',
      pfNumber: emp.pfNotApplicable
        ? 'Not Applicable'
        : rawPf
          ? maskIdentifier(rawPf, 4)
          : 'Not Provided',
      panNumber: rawPan ? maskPan(rawPan) : 'Not Provided',
      esicNumber: emp.esicNotApplicable
        ? 'Not Applicable'
        : rawEsic
          ? maskIdentifier(rawEsic, 4)
          : 'Not Provided',
    },
    attendance: {
      totalCalendarDays,
      presentDays,
      paidHolidays,
      weeklyOffs,
      absentDays,
      paidLeaves: round2(paidLeaves),
      unpaidLeaves: round2(unpaidLeaves),
      totalSubmittedHours,
      approvedWorkingHours,
      overtimeHours,
      wagesPerDay: structure?.wagesPerDay ? round2(Number(structure.wagesPerDay)) : null,
      hourlySalaryRate: round2(hourlySalaryRate),
    },
    bank: {
      accountHolderName: emp.bankDetails?.accountHolderName || 'Not Provided',
      bankName: emp.bankDetails?.bankName || 'Not Provided',
      accountNumber: rawBankAcc ? maskAccountNumber(rawBankAcc) : 'Not Provided',
      ifscCode: emp.bankDetails?.ifscCode || 'Not Provided',
      branchName: emp.bankDetails?.branchName || 'Not Provided',
    },
    earnings: {
      basicPlusDa,
      hra,
      washingAllowance,
      separateDa,
      daIncludedInBasic,
      overtimeAmount,
      miscAllowance,
      otherEarnings,
      totalEarnings,
      lateCutting,
      adjustedGrossEarnings,
    },
    deductions: {
      providentFund,
      professionalTax,
      esic,
      mlwf,
      salaryAdvanceRecovery,
      lateCutting,
      insurance,
      tds,
      otherDeductions,
      totalDeductions,
    },
    advance: {
      advanceAmount,
      recoveredThisPeriod: salaryAdvanceRecovery,
      remainingBalance: remainingAdvanceBalance,
      applicableBalanceDate: periodEndStr,
    },
    summary: {
      grossEarnings: totalEarnings,
      totalDeductions,
      netPayableSalary,
      amountPaid: 0,
      outstandingBalance: netPayableSalary,
    },
    payment: {
      paymentDate: null,
      paymentMethod: null,
      transactionReference: null,
      paymentStatus: 'UNPAID',
    },
    adjustmentReason: input.adjustmentReason?.trim() || null,
    generatedAtISO: new Date().toISOString(),
  };
}
