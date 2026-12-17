import { Router } from 'express';
import {
  ClientPaymentStatus,
  PaymentMethod,
  Prisma,
  Role,
  SalaryType,
  WorkLogApprovalStatus,
} from '@prisma/client';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import {
  computeCompanyFinanceOverview,
  computeEmployeeFinancialDetail,
  findApplicableRate,
} from '../services/financeService.js';
import { formatDateISO, parseDateISO } from '../utils/dates.js';
import { fromPaise, multiplyHoursAndRate, sumDecimals, toPaise } from '../utils/money.js';

const router = Router();
router.use(requireAuth, requirePasswordChanged, requireRole(Role.ADMIN));

const optionalRateField = (minExclusive: boolean, label: string) =>
  z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z
      .coerce.number({ error: `${label} must be a valid number.` })
      .refine((n) => Number.isFinite(n), `${label} must be a valid number.`)
      .refine(
        (n) => (minExclusive ? n > 0 : n >= 0),
        minExclusive ? `${label} must be greater than 0.` : `${label} must be 0 or greater.`
      )
      .refine((n) => n <= 1000000, `${label} cannot exceed 1,000,000.`)
      .optional()
  );

const optionalAnnualField = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : val),
  z
    .coerce.number({ error: 'Annual salary must be a valid number.' })
    .refine((n) => Number.isFinite(n), 'Annual salary must be a valid number.')
    .refine((n) => n > 0, 'Annual salary must be greater than 0.')
    .refine((n) => n <= 100000000, 'Annual salary cannot exceed 10,00,00,000.')
    .optional()
);

const financialRatesSchema = z.object({
  salaryType: z.enum(['HOURLY', 'FIXED_ANNUAL']).optional(),
  salaryHourlyRate: optionalRateField(true, 'Employee hourly salary rate'),
  annualSalary: optionalAnnualField,
  billingHourlyRate: optionalRateField(false, 'Client hourly billing rate'),
  effectiveFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Effective date must be in YYYY-MM-DD format.')
    .refine((s) => {
      const [y, m, d] = s.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    }, 'Effective date is not a valid calendar date.'),
});

const createBillingSchema = z.object({
  employeeId: z.string().min(1),
  clientName: z.string().trim().min(2, 'Client name is required.').max(160),
  projectName: z.string().trim().max(160).optional(),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  remarks: z.string().trim().max(500).optional(),
});

const recordClientPaymentSchema = z.object({
  billingId: z.string().min(1),
  idempotencyKey: z.string().min(8).max(100),
  amountReceived: z.coerce.number().positive('Amount received must be greater than zero.'),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: z.enum([
    'BANK_TRANSFER',
    'NEFT',
    'RTGS',
    'IMPS',
    'UPI',
    'CHEQUE',
    'CASH',
    'OTHER',
  ]),
  transactionReference: z.string().trim().min(3, 'Transaction reference is required.').max(120),
  remarks: z.string().trim().max(500).optional(),
});

router.get('/overview', async (req, res, next) => {
  try {
    const q = req.query;
    const data = await computeCompanyFinanceOverview({
      period: typeof q.period === 'string' ? q.period : undefined,
      from: typeof q.from === 'string' ? q.from : undefined,
      to: typeof q.to === 'string' ? q.to : undefined,
      month: typeof q.month === 'string' ? q.month : undefined,
      employeeId: typeof q.employeeId === 'string' ? q.employeeId : undefined,
      managerId: typeof q.managerId === 'string' ? q.managerId : undefined,
      accountStatus: typeof q.accountStatus === 'string' ? q.accountStatus : undefined,
      profitFilter: typeof q.profitFilter === 'string' ? q.profitFilter : undefined,
      paymentStatus: typeof q.paymentStatus === 'string' ? q.paymentStatus : undefined,
      search: typeof q.search === 'string' ? q.search : undefined,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/employee/:employeeId', async (req, res, next) => {
  try {
    const q = req.query;
    const detail = await computeEmployeeFinancialDetail(String(req.params.employeeId), {
      period: typeof q.period === 'string' ? q.period : undefined,
      from: typeof q.from === 'string' ? q.from : undefined,
      to: typeof q.to === 'string' ? q.to : undefined,
      month: typeof q.month === 'string' ? q.month : undefined,
    });
    res.json(detail);
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.post('/rates/:employeeId', async (req, res, next) => {
  try {
    const employeeId = String(req.params.employeeId);
    const parsed = financialRatesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid rate input.' });
      return;
    }

    const { salaryType, salaryHourlyRate, annualSalary, billingHourlyRate, effectiveFrom } = parsed.data;
    const isFixedAnnual = salaryType === 'FIXED_ANNUAL';
    const hasSalaryInput = isFixedAnnual
      ? annualSalary !== undefined
      : salaryHourlyRate !== undefined;

    if (!hasSalaryInput && billingHourlyRate === undefined) {
      res.status(400).json({ error: 'Provide at least one rate to update.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({ where: { id: employeeId } });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const effDate = parseDateISO(effectiveFrom);
    const dayBefore = new Date(effDate.getTime() - 86400000);

    const upsertBillingRate = async (
      txClient: Prisma.TransactionClient,
      hourlyRateNum: number
    ) => {
      const existing = await txClient.clientBillingRate.findMany({
        where: { employeeId: emp.id },
        orderBy: { effectiveFrom: 'asc' },
      });
      const rateDecimal = new Prisma.Decimal(hourlyRateNum.toFixed(2));
      const sameDateRecord = existing.find((r) => r.effectiveFrom.getTime() === effDate.getTime());
      if (sameDateRecord) {
        return txClient.clientBillingRate.update({
          where: { id: sameDateRecord.id },
          data: { hourlyRate: rateDecimal, createdBy: req.auth!.userId },
        });
      }
      for (const r of existing) {
        if (r.effectiveFrom < effDate && (!r.effectiveTo || r.effectiveTo >= effDate)) {
          await txClient.clientBillingRate.update({
            where: { id: r.id },
            data: { effectiveTo: dayBefore },
          });
        }
      }
      const nextRate = existing.find((r) => r.effectiveFrom > effDate);
      const effectiveTo = nextRate ? new Date(nextRate.effectiveFrom.getTime() - 86400000) : null;
      return txClient.clientBillingRate.create({
        data: {
          employeeId: emp.id,
          hourlyRate: rateDecimal,
          effectiveFrom: effDate,
          effectiveTo,
          createdBy: req.auth!.userId,
        },
      });
    };

    const upsertSalaryRate = async (txClient: Prisma.TransactionClient) => {
      const existing = await txClient.salaryRate.findMany({
        where: { employeeId: emp.id },
        orderBy: { effectiveFrom: 'asc' },
      });

      const resolvedSalaryType = isFixedAnnual ? SalaryType.FIXED_ANNUAL : SalaryType.HOURLY;
      const annualDec =
        isFixedAnnual && annualSalary !== undefined
          ? new Prisma.Decimal(annualSalary.toFixed(2))
          : null;
      const monthlyDec =
        isFixedAnnual && annualSalary !== undefined
          ? new Prisma.Decimal((annualSalary / 12).toFixed(2))
          : null;
      const hourlyDec =
        !isFixedAnnual && salaryHourlyRate !== undefined
          ? new Prisma.Decimal(salaryHourlyRate.toFixed(2))
          : new Prisma.Decimal('0.00');

      const sameDateRecord = existing.find((r) => r.effectiveFrom.getTime() === effDate.getTime());
      if (sameDateRecord) {
        return txClient.salaryRate.update({
          where: { id: sameDateRecord.id },
          data: {
            salaryType: resolvedSalaryType,
            hourlyRate: hourlyDec,
            annualSalary: annualDec,
            monthlySalary: monthlyDec,
            createdBy: req.auth!.userId,
          },
        });
      }

      for (const r of existing) {
        if (r.effectiveFrom < effDate && (!r.effectiveTo || r.effectiveTo >= effDate)) {
          await txClient.salaryRate.update({
            where: { id: r.id },
            data: { effectiveTo: dayBefore },
          });
        }
      }

      const nextRate = existing.find((r) => r.effectiveFrom > effDate);
      const effectiveTo = nextRate ? new Date(nextRate.effectiveFrom.getTime() - 86400000) : null;

      return txClient.salaryRate.create({
        data: {
          employeeId: emp.id,
          salaryType: resolvedSalaryType,
          hourlyRate: hourlyDec,
          annualSalary: annualDec,
          monthlySalary: monthlyDec,
          effectiveFrom: effDate,
          effectiveTo,
          createdBy: req.auth!.userId,
        },
      });
    };

    const saved = await prisma.$transaction(async (tx) => {
      const salaryRate = hasSalaryInput ? await upsertSalaryRate(tx) : null;

      const billingRate =
        billingHourlyRate !== undefined
          ? await upsertBillingRate(tx, billingHourlyRate)
          : null;

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'EMPLOYEE_FINANCIAL_RATES_UPDATED',
        entityType: 'EMPLOYEE_PROFILE',
        entityId: emp.id,
        newValue: {
          salaryType: isFixedAnnual ? 'FIXED_ANNUAL' : 'HOURLY',
          salaryHourlyRate,
          annualSalary,
          monthlySalary:
            isFixedAnnual && annualSalary !== undefined
              ? Number((annualSalary / 12).toFixed(2))
              : undefined,
          billingHourlyRate,
          effectiveFrom,
        },
        ipAddress: req.ip,
        tx,
      });

      return { salaryRate, billingRate };
    });

    res.status(201).json({
      message: `Financial rates saved cleanly for ${emp.fullName}.`,
      salaryRate: saved.salaryRate
        ? {
            id: saved.salaryRate.id,
            salaryType: saved.salaryRate.salaryType,
            hourlyRate: Number(saved.salaryRate.hourlyRate),
            annualSalary: saved.salaryRate.annualSalary ? Number(saved.salaryRate.annualSalary) : null,
            monthlySalary: saved.salaryRate.monthlySalary ? Number(saved.salaryRate.monthlySalary) : null,
            effectiveFrom: formatDateISO(saved.salaryRate.effectiveFrom),
            effectiveTo: saved.salaryRate.effectiveTo
              ? formatDateISO(saved.salaryRate.effectiveTo)
              : null,
          }
        : null,
      billingRate: saved.billingRate
        ? {
            id: saved.billingRate.id,
            hourlyRate: Number(saved.billingRate.hourlyRate),
            effectiveFrom: formatDateISO(saved.billingRate.effectiveFrom),
            effectiveTo: saved.billingRate.effectiveTo
              ? formatDateISO(saved.billingRate.effectiveTo)
              : null,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/collections', async (req, res, next) => {
  try {
    const employeeId = typeof req.query.employeeId === 'string' && req.query.employeeId ? req.query.employeeId : undefined;
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;

    const billings = await prisma.clientBillingRecord.findMany({
      where: {
        employee: { user: { deletedAt: null } },
        ...(employeeId ? { employeeId } : {}),
        ...(status ? { paymentStatus: status as ClientPaymentStatus } : {}),
      },
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true } },
        payments: { orderBy: { paymentDate: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      billings: billings.map((b) => ({
        id: b.id,
        employeeId: b.employeeId,
        employeeCode: b.employee.employeeCode,
        employeeName: b.employee.fullName,
        clientName: b.clientName,
        projectName: b.projectName || '',
        periodStart: formatDateISO(b.periodStart),
        periodEnd: formatDateISO(b.periodEnd),
        totalBillableHours: Number(b.totalBillableHours),
        totalBillableAmount: Number(b.totalBillableAmount),
        amountReceived: Number(b.amountReceived),
        outstandingAmount: Number(b.outstandingAmount),
        paymentStatus: b.paymentStatus,
        remarks: b.remarks || '',
        payments: b.payments.map((p) => ({
          id: p.id,
          amountReceived: Number(p.amountReceived),
          paymentDate: formatDateISO(p.paymentDate),
          paymentMethod: p.paymentMethod,
          transactionReference: p.transactionReference,
          remarks: p.remarks || '',
        })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/billings', async (req, res, next) => {
  try {
    const parsed = createBillingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid billing data.' });
      return;
    }

    const { employeeId, clientName, projectName, periodStart, periodEnd, remarks } = parsed.data;
    const start = parseDateISO(periodStart);
    const end = parseDateISO(periodEnd);
    if (start > end) {
      res.status(400).json({ error: 'Period Start cannot be after Period End.' });
      return;
    }

    const billing = await prisma.$transaction(async (tx) => {
      const emp = await tx.employeeProfile.findUnique({
        where: { id: employeeId },
        include: { clientBillingRates: { orderBy: { effectiveFrom: 'desc' } } },
      });
      if (!emp) {
        throw Object.assign(new Error('Employee not found.'), { statusCode: 404 });
      }

      const unbilledLogs = await tx.workLog.findMany({
        where: {
          employeeId: emp.id,
          approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
          isBillable: true,
          workDate: { gte: start, lte: end },
          clientBillingItem: { is: null },
        },
        orderBy: { workDate: 'asc' },
      });

      if (unbilledLogs.length === 0) {
        throw Object.assign(
          new Error('No unbilled Admin-approved billable work logs found in this period.'),
          { statusCode: 409 }
        );
      }

      const items: Array<{
        workLogId: string;
        billableHours: Prisma.Decimal;
        applicableBillingRate: Prisma.Decimal;
        billedAmount: Prisma.Decimal;
      }> = [];

      for (const l of unbilledLogs) {
        const rate = findApplicableRate(emp.clientBillingRates, l.workDate);
        if (!rate) {
          throw Object.assign(
            new Error(
              `No client billing rate configured for ${emp.fullName} on ${formatDateISO(l.workDate)}.`
            ),
            { statusCode: 400 }
          );
        }
        const hrs = l.billableHours ?? l.hoursWorked;
        items.push({
          workLogId: l.id,
          billableHours: hrs,
          applicableBillingRate: rate,
          billedAmount: multiplyHoursAndRate(hrs, rate),
        });
      }

      const totalHours = sumDecimals(items.map((i) => i.billableHours));
      const totalAmount = sumDecimals(items.map((i) => i.billedAmount));

      const rec = await tx.clientBillingRecord.create({
        data: {
          employeeId: emp.id,
          clientName,
          projectName: projectName || null,
          periodStart: start,
          periodEnd: end,
          totalBillableHours: totalHours,
          totalBillableAmount: totalAmount,
          amountReceived: new Prisma.Decimal(0),
          outstandingAmount: totalAmount,
          paymentStatus: ClientPaymentStatus.UNPAID,
          remarks: remarks || null,
          createdBy: req.auth!.userId,
        },
      });

      for (const item of items) {
        await tx.clientBillingItem.create({
          data: {
            billingId: rec.id,
            workLogId: item.workLogId,
            billableHours: item.billableHours,
            applicableBillingRate: item.applicableBillingRate,
            billedAmount: item.billedAmount,
          },
        });
      }

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'CLIENT_BILLING_CREATED',
        entityType: 'CLIENT_BILLING_RECORD',
        entityId: rec.id,
        newValue: {
          employeeId: emp.id,
          clientName,
          totalBillableAmount: totalAmount.toFixed(2),
        },
        ipAddress: req.ip,
        tx,
      });

      return rec;
    });

    res.status(201).json({
      message: 'Client billing record generated from unbilled approved work logs.',
      billing,
    });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.post('/payments', async (req, res, next) => {
  try {
    const parsed = recordClientPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid client payment.' });
      return;
    }

    const d = parsed.data;
    const existingByKey = await prisma.clientPayment.findUnique({
      where: { idempotencyKey: d.idempotencyKey },
    });
    if (existingByKey) {
      res.status(200).json({ message: 'Client payment already recorded.', payment: existingByKey });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const billing = await tx.clientBillingRecord.findUnique({
        where: { id: d.billingId },
      });
      if (!billing) {
        throw Object.assign(new Error('Client billing record not found.'), { statusCode: 404 });
      }

      const amtPaise = toPaise(d.amountReceived.toFixed(2));
      const outPaise = toPaise(billing.outstandingAmount);
      if (amtPaise > outPaise) {
        throw Object.assign(
          new Error(
            `Received amount (₹${d.amountReceived.toFixed(2)}) exceeds outstanding balance (₹${billing.outstandingAmount.toFixed(2)}).`
          ),
          { statusCode: 400 }
        );
      }

      const payment = await tx.clientPayment.create({
        data: {
          billingId: billing.id,
          employeeId: billing.employeeId,
          idempotencyKey: d.idempotencyKey,
          amountReceived: new Prisma.Decimal(d.amountReceived.toFixed(2)),
          paymentDate: parseDateISO(d.paymentDate),
          paymentMethod: d.paymentMethod as PaymentMethod,
          transactionReference: d.transactionReference,
          remarks: d.remarks || null,
          recordedBy: req.auth!.userId,
        },
      });

      const newReceivedPaise = toPaise(billing.amountReceived) + amtPaise;
      const newOutstandingPaise = outPaise - amtPaise;
      const newStatus =
        newOutstandingPaise <= 0n ? ClientPaymentStatus.PAID : ClientPaymentStatus.PARTIAL;

      await tx.clientBillingRecord.update({
        where: { id: billing.id },
        data: {
          amountReceived: fromPaise(newReceivedPaise),
          outstandingAmount: fromPaise(newOutstandingPaise > 0n ? newOutstandingPaise : 0n),
          paymentStatus: newStatus,
        },
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'CLIENT_PAYMENT_RECORDED',
        entityType: 'CLIENT_PAYMENT',
        entityId: payment.id,
        newValue: {
          billingId: billing.id,
          amountReceived: d.amountReceived.toFixed(2),
          transactionReference: d.transactionReference,
          newStatus,
        },
        ipAddress: req.ip,
        tx,
      });

      return payment;
    });

    res.status(201).json({
      message: 'Client payment recorded cleanly.',
      payment: result,
    });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.get('/export/pdf', async (req, res, next) => {
  try {
    const q = req.query;
    const data = await computeCompanyFinanceOverview({
      period: typeof q.period === 'string' ? q.period : undefined,
      from: typeof q.from === 'string' ? q.from : undefined,
      to: typeof q.to === 'string' ? q.to : undefined,
      month: typeof q.month === 'string' ? q.month : undefined,
      employeeId: typeof q.employeeId === 'string' ? q.employeeId : undefined,
      managerId: typeof q.managerId === 'string' ? q.managerId : undefined,
      accountStatus: typeof q.accountStatus === 'string' ? q.accountStatus : undefined,
      profitFilter: typeof q.profitFilter === 'string' ? q.profitFilter : undefined,
      paymentStatus: typeof q.paymentStatus === 'string' ? q.paymentStatus : undefined,
      search: typeof q.search === 'string' ? q.search : undefined,
    });

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="lcaptech-profit-loss-${data.period.from}-to-${data.period.to}.pdf"`
      );
      res.send(Buffer.concat(chunks));
    });

    doc.fontSize(16).fillColor('#0F172A').text('LCAPTECH — Revenue, Salary & Profit/Loss Report');
    doc
      .fontSize(9)
      .fillColor('#64748B')
      .text(`Period: ${data.period.from} to ${data.period.to} (Asia/Kolkata)`);
    doc.moveDown(0.8);

    const s = data.summary;
    doc.fontSize(11).fillColor('#1D4ED8').text('Company Financial Summary (INR)');
    doc
      .fontSize(9)
      .fillColor('#0F172A')
      .text(
        `Revenue Earned: INR ${s.totalRevenueEarned.toFixed(2)} | Salary Expense: INR ${s.totalSalaryExpense.toFixed(2)} | Gross P&L: INR ${s.grossProfitOrLoss.toFixed(2)} | Margin: ${s.overallProfitMarginPercent !== null ? `${s.overallProfitMarginPercent}%` : 'N/A'}`
      );
    doc.text(
      `Salary Paid: INR ${s.totalSalaryPaid.toFixed(2)} | Pending Salary: INR ${s.totalPendingSalary.toFixed(2)} | Client Received: INR ${s.totalClientPaymentsReceived.toFixed(2)} | Client Outstanding: INR ${s.outstandingClientPayments.toFixed(2)}`
    );
    doc.moveDown(0.8);

    doc.fontSize(11).fillColor('#1D4ED8').text('Employee-Wise Profit & Loss');
    doc.moveDown(0.3);
    if (data.employees.length === 0) {
      doc.fontSize(9).fillColor('#64748B').text('No employee financial records match this filter.');
    } else {
      for (const e of data.employees.slice(0, 45)) {
        doc
          .fontSize(8.5)
          .fillColor('#0F172A')
          .text(
            `${e.employeeCode} ${e.fullName} — Hrs: ${e.approvedHours}h | Rev: INR ${e.totalRevenue.toFixed(2)} | Sal Exp: INR ${e.totalSalaryExpense.toFixed(2)} | P&L: INR ${e.grossProfitOrLoss.toFixed(2)} (${e.profitMarginPercent !== null ? `${e.profitMarginPercent}%` : 'Rate Not Configured'})`
          );
      }
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

export default router;
