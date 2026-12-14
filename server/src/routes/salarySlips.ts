import { Router } from 'express';
import { Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { createNotification } from '../services/notifications.js';
import {
  buildSalarySlipFilename,
  generateSalarySlipPdfBuffer,
} from '../services/pdfSalarySlip.js';
import { publishPortalEvent } from '../services/realtime.js';
import {
  calculateSalarySlipPreview,
  type SalarySlipSnapshot,
} from '../services/salarySlipService.js';
import { generateRandomToken } from '../utils/crypto.js';
import { formatDateISO, parseDateISO } from '../utils/dates.js';

const router = Router();
router.use(requireAuth, requirePasswordChanged, requireRole(Role.ADMIN));

const componentTypeSchema = z.enum(['FIXED', 'PERCENT']).default('FIXED');
const nonNegNum = z.coerce.number().finite().min(0).max(10_000_000).default(0);

const salaryStructureSchema = z.object({
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  wagesPerDay: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : v),
    z.coerce.number().finite().min(0).max(1_000_000).nullable()
  ),
  basicPlusDa: nonNegNum,
  basicPlusDaType: componentTypeSchema,
  hra: nonNegNum,
  hraType: componentTypeSchema,
  washingAllowance: nonNegNum,
  washingAllowanceType: componentTypeSchema,
  separateDa: nonNegNum,
  separateDaType: componentTypeSchema,
  daIncludedInBasic: z.boolean().default(true),
  overtimeRate: nonNegNum,
  miscAllowance: nonNegNum,
  otherEarnings: nonNegNum,
  pfContribution: nonNegNum,
  pfType: componentTypeSchema,
  professionalTax: nonNegNum,
  esicContribution: nonNegNum,
  esicType: componentTypeSchema,
  mlwfContribution: nonNegNum,
  insuranceDeduction: nonNegNum,
  tdsDeduction: nonNegNum,
  salaryAdvanceBalance: nonNegNum,
  salaryAdvanceRecovery: nonNegNum,
  lateCutting: nonNegNum,
  otherDeductions: nonNegNum,
  remarks: z.string().trim().max(500).optional().or(z.literal('')),
});

const slipPreviewSchema = z.object({
  employeeId: z.string().min(1),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  overtimeHours: z.coerce.number().finite().min(0).max(500).optional(),
  adjustmentEarnings: z.coerce.number().finite().min(0).max(10_000_000).optional(),
  adjustmentDeductions: z.coerce.number().finite().min(0).max(10_000_000).optional(),
  lateCuttingOverride: z.coerce.number().finite().min(0).max(10_000_000).optional(),
  adjustmentReason: z.string().trim().max(500).optional(),
});

const recordSlipPaymentSchema = z.object({
  amountPaid: z.coerce.number().finite().positive('Payment amount must be greater than zero.'),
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
});

router.get('/employees/:employeeId/salary-structure', async (req, res, next) => {
  try {
    const employeeId = String(req.params.employeeId);
    const structures = await prisma.salaryStructure.findMany({
      where: { employeeId },
      orderBy: { effectiveFrom: 'desc' },
    });

    res.json({
      structures: structures.map((s) => ({
        ...s,
        effectiveFrom: formatDateISO(s.effectiveFrom),
        effectiveTo: s.effectiveTo ? formatDateISO(s.effectiveTo) : null,
        wagesPerDay: s.wagesPerDay !== null ? Number(s.wagesPerDay) : null,
        basicPlusDa: Number(s.basicPlusDa),
        hra: Number(s.hra),
        washingAllowance: Number(s.washingAllowance),
        separateDa: Number(s.separateDa),
        overtimeRate: Number(s.overtimeRate),
        miscAllowance: Number(s.miscAllowance),
        otherEarnings: Number(s.otherEarnings),
        pfContribution: Number(s.pfContribution),
        professionalTax: Number(s.professionalTax),
        esicContribution: Number(s.esicContribution),
        mlwfContribution: Number(s.mlwfContribution),
        insuranceDeduction: Number(s.insuranceDeduction),
        tdsDeduction: Number(s.tdsDeduction),
        salaryAdvanceBalance: Number(s.salaryAdvanceBalance),
        salaryAdvanceRecovery: Number(s.salaryAdvanceRecovery),
        lateCutting: Number(s.lateCutting),
        otherDeductions: Number(s.otherDeductions),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/employees/:employeeId/salary-structure', async (req, res, next) => {
  try {
    const employeeId = String(req.params.employeeId);
    const parsed = salaryStructureSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid salary structure.' });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({ where: { id: employeeId } });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const d = parsed.data;
    const effDate = parseDateISO(d.effectiveFrom);
    const dayBefore = new Date(effDate.getTime() - 86400000);

    const dec = (n: number) => new Prisma.Decimal(n.toFixed(2));

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.salaryStructure.findMany({
        where: { employeeId: emp.id },
        orderBy: { effectiveFrom: 'asc' },
      });

      const payload = {
        wagesPerDay: d.wagesPerDay !== null ? dec(d.wagesPerDay) : null,
        basicPlusDa: dec(d.basicPlusDa),
        basicPlusDaType: d.basicPlusDaType,
        hra: dec(d.hra),
        hraType: d.hraType,
        washingAllowance: dec(d.washingAllowance),
        washingAllowanceType: d.washingAllowanceType,
        separateDa: d.daIncludedInBasic ? dec(0) : dec(d.separateDa),
        separateDaType: d.separateDaType,
        daIncludedInBasic: d.daIncludedInBasic,
        overtimeRate: dec(d.overtimeRate),
        miscAllowance: dec(d.miscAllowance),
        otherEarnings: dec(d.otherEarnings),
        pfContribution: dec(d.pfContribution),
        pfType: d.pfType,
        professionalTax: dec(d.professionalTax),
        esicContribution: dec(d.esicContribution),
        esicType: d.esicType,
        mlwfContribution: dec(d.mlwfContribution),
        insuranceDeduction: dec(d.insuranceDeduction),
        tdsDeduction: dec(d.tdsDeduction),
        salaryAdvanceBalance: dec(d.salaryAdvanceBalance),
        salaryAdvanceRecovery: dec(d.salaryAdvanceRecovery),
        lateCutting: dec(d.lateCutting),
        otherDeductions: dec(d.otherDeductions),
        remarks: d.remarks || null,
        createdBy: req.auth!.userId,
      };

      const sameDate = existing.find((r) => r.effectiveFrom.getTime() === effDate.getTime());
      let record;
      if (sameDate) {
        record = await tx.salaryStructure.update({
          where: { id: sameDate.id },
          data: payload,
        });
      } else {
        for (const r of existing) {
          if (r.effectiveFrom < effDate && (!r.effectiveTo || r.effectiveTo >= effDate)) {
            await tx.salaryStructure.update({
              where: { id: r.id },
              data: { effectiveTo: dayBefore },
            });
          }
        }
        const nextStruct = existing.find((r) => r.effectiveFrom > effDate);
        const effectiveTo = nextStruct
          ? new Date(nextStruct.effectiveFrom.getTime() - 86400000)
          : null;

        record = await tx.salaryStructure.create({
          data: {
            employeeId: emp.id,
            effectiveFrom: effDate,
            effectiveTo,
            ...payload,
          },
        });
      }

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_UPDATED_SALARY_STRUCTURE',
        entityType: 'SALARY_STRUCTURE',
        entityId: record.id,
        newValue: { employeeId: emp.id, effectiveFrom: d.effectiveFrom },
        ipAddress: req.ip,
        tx,
      });

      return record;
    });

    res.json({
      message: `Salary structure saved for ${emp.fullName}.`,
      structure: {
        ...saved,
        effectiveFrom: formatDateISO(saved.effectiveFrom),
        effectiveTo: saved.effectiveTo ? formatDateISO(saved.effectiveTo) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/salary-slips/preview', async (req, res, next) => {
  try {
    const parsed = slipPreviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid preview parameters.' });
      return;
    }

    const snapshot = await calculateSalarySlipPreview(parsed.data);
    res.json({ preview: snapshot });
  } catch (err: any) {
    if (err?.statusCode) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.post('/salary-slips/finalize', async (req, res, next) => {
  try {
    const parsed = slipPreviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid salary slip parameters.' });
      return;
    }

    const seq = Date.now().toString().slice(-6);
    const verificationToken = generateRandomToken(16);
    const snapshot = await calculateSalarySlipPreview({
      ...parsed.data,
      verificationToken,
    });

    const slipNumber = `${snapshot.slipNumber}-${seq}`;
    snapshot.slipNumber = slipNumber;

    const periodStart = parseDateISO(snapshot.periodStart);
    const periodEnd = parseDateISO(snapshot.periodEnd);

    const existing = await prisma.salarySlip.findFirst({
      where: {
        employeeId: parsed.data.employeeId,
        salaryMonth: snapshot.salaryMonth,
        salaryYear: snapshot.salaryYear,
        periodStart,
        periodEnd,
        status: 'FINALIZED',
      },
    });
    if (existing) {
      res.status(409).json({
        error: `A finalized salary slip (${existing.slipNumber}) already exists for this employee and period.`,
      });
      return;
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: parsed.data.employeeId },
      select: { id: true, userId: true, fullName: true },
    });
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const dec = (n: number) => new Prisma.Decimal(n.toFixed(2));

    const slip = await prisma.$transaction(async (tx) => {
      const created = await tx.salarySlip.create({
        data: {
          slipNumber,
          verificationToken,
          employeeId: emp.id,
          salaryMonth: snapshot.salaryMonth,
          salaryYear: snapshot.salaryYear,
          periodStart,
          periodEnd,
          status: 'FINALIZED',
          approvedHours: dec(snapshot.attendance.approvedWorkingHours),
          overtimeHours: dec(snapshot.attendance.overtimeHours),
          grossEarnings: dec(snapshot.summary.grossEarnings),
          lateCutting: dec(snapshot.earnings.lateCutting),
          adjustedEarnings: dec(snapshot.earnings.adjustedGrossEarnings),
          totalDeductions: dec(snapshot.summary.totalDeductions),
          netPayableSalary: dec(snapshot.summary.netPayableSalary),
          amountPaid: dec(0),
          outstandingBalance: dec(snapshot.summary.netPayableSalary),
          paymentStatus: 'UNPAID',
          slipSnapshot: snapshot as unknown as Prisma.InputJsonValue,
          finalizedBy: req.auth!.userId,
          finalizedAt: new Date(),
        },
      });

      await createNotification({
        userId: emp.userId,
        notificationType: 'SALARY_SLIP_GENERATED',
        title: `Salary Slip Ready — ${snapshot.monthLabel}`,
        message: `Your salary slip (${slipNumber}) for ${snapshot.monthLabel} has been finalized and is available to view and download.`,
        relatedRecordId: created.id,
        linkPath: '/employee/dashboard?tab=receipts',
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_FINALIZED_SALARY_SLIP',
        entityType: 'SALARY_SLIP',
        entityId: created.id,
        newValue: {
          slipNumber,
          employeeId: emp.id,
          netPayableSalary: snapshot.summary.netPayableSalary,
        },
        ipAddress: req.ip,
        tx,
      });

      return created;
    });

    publishPortalEvent({
      type: 'payment.recorded',
      employeeId: emp.id,
      targetUserId: emp.userId,
      entityId: slip.id,
    });

    res.status(201).json({
      message: `Salary slip ${slipNumber} finalized for ${emp.fullName}.`,
      salarySlip: {
        ...slip,
        periodStart: formatDateISO(slip.periodStart),
        periodEnd: formatDateISO(slip.periodEnd),
        netPayableSalary: Number(slip.netPayableSalary),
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

router.post('/salary-slips/:id/record-payment', async (req, res, next) => {
  try {
    const parsed = recordSlipPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment input.' });
      return;
    }

    const slip = await prisma.salarySlip.findUnique({
      where: { id: String(req.params.id) },
      include: { employee: { select: { id: true, userId: true, fullName: true } } },
    });
    if (!slip) {
      res.status(404).json({ error: 'Salary slip not found.' });
      return;
    }
    if (slip.paymentStatus === 'PAID') {
      res.status(409).json({ error: 'This salary slip has already been marked as PAID.' });
      return;
    }

    const netPayable = Number(slip.netPayableSalary);
    const alreadyPaid = Number(slip.amountPaid);
    const newPaid = Number((alreadyPaid + parsed.data.amountPaid).toFixed(2));
    if (newPaid > netPayable + 0.01) {
      res.status(400).json({
        error: `Payment exceeds remaining payable balance (${(netPayable - alreadyPaid).toFixed(2)}).`,
      });
      return;
    }

    const outstanding = Number(Math.max(0, netPayable - newPaid).toFixed(2));
    const nextStatus: 'PAID' | 'PARTIAL' = outstanding <= 0.01 ? 'PAID' : 'PARTIAL';

    const snapshot = slip.slipSnapshot as unknown as SalarySlipSnapshot;
    const updatedSnapshot: SalarySlipSnapshot = {
      ...snapshot,
      summary: {
        ...snapshot.summary,
        amountPaid: newPaid,
        outstandingBalance: outstanding,
      },
      payment: {
        paymentDate: parsed.data.paymentDate,
        paymentMethod: parsed.data.paymentMethod,
        transactionReference: parsed.data.transactionReference,
        paymentStatus: nextStatus,
      },
    };

    const updated = await prisma.$transaction(async (tx) => {
      const resSlip = await tx.salarySlip.update({
        where: { id: slip.id },
        data: {
          amountPaid: new Prisma.Decimal(newPaid.toFixed(2)),
          outstandingBalance: new Prisma.Decimal(outstanding.toFixed(2)),
          paymentStatus: nextStatus,
          slipSnapshot: updatedSnapshot as unknown as Prisma.InputJsonValue,
        },
      });

      await createNotification({
        userId: slip.employee.userId,
        notificationType: 'SALARY_PAYMENT_RECORDED',
        title: `Salary Payment Recorded — ${snapshot.monthLabel}`,
        message: `A salary payment of INR ${parsed.data.amountPaid.toFixed(2)} (Ref: ${parsed.data.transactionReference}) has been recorded for ${slip.slipNumber}. Your updated salary slip is available.`,
        relatedRecordId: slip.id,
        linkPath: '/employee/dashboard?tab=receipts',
        tx,
      });

      await recordAuditLog({
        performedBy: req.auth!.userId,
        action: 'ADMIN_RECORDED_SALARY_SLIP_PAYMENT',
        entityType: 'SALARY_SLIP',
        entityId: slip.id,
        newValue: {
          amountPaid: parsed.data.amountPaid,
          paymentMethod: parsed.data.paymentMethod,
          transactionReference: parsed.data.transactionReference,
          paymentStatus: nextStatus,
        },
        ipAddress: req.ip,
        tx,
      });

      return resSlip;
    });

    publishPortalEvent({
      type: 'payment.recorded',
      employeeId: slip.employee.id,
      targetUserId: slip.employee.userId,
      entityId: slip.id,
    });

    res.json({
      message: `Payment recorded cleanly for ${slip.slipNumber}.`,
      salarySlip: {
        ...updated,
        amountPaid: Number(updated.amountPaid),
        outstandingBalance: Number(updated.outstandingBalance),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/salary-slips', async (req, res, next) => {
  try {
    const employeeId = typeof req.query.employeeId === 'string' && req.query.employeeId ? req.query.employeeId : undefined;
    const month = req.query.month ? Number(req.query.month) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;

    const slips = await prisma.salarySlip.findMany({
      where: {
        ...(employeeId ? { employeeId } : {}),
        ...(month && Number.isInteger(month) ? { salaryMonth: month } : {}),
        ...(year && Number.isInteger(year) ? { salaryYear: year } : {}),
      },
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true } },
      },
      orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      salarySlips: slips.map((s) => ({
        id: s.id,
        slipNumber: s.slipNumber,
        employeeId: s.employeeId,
        employee: s.employee,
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

router.get('/salary-slips/:id/pdf', async (req, res, next) => {
  try {
    const slip = await prisma.salarySlip.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!slip) {
      res.status(404).json({ error: 'Salary slip not found.' });
      return;
    }

    const snapshot = slip.slipSnapshot as unknown as SalarySlipSnapshot;
    const pdfBuffer = await generateSalarySlipPdfBuffer(snapshot);
    const filename = buildSalarySlipFilename(snapshot);

    await recordAuditLog({
      performedBy: req.auth!.userId,
      action: 'ADMIN_DOWNLOADED_SALARY_SLIP',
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
