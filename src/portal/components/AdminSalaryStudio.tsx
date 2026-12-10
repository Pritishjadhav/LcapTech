import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

interface AdminSalaryStudioProps {
  employees: any[];
  todayISO: string;
  initialEmployeeId?: string;
  onRateAdded: (empId: string, rate: string, effectiveFrom: string) => Promise<void>;
  onUnlockSensitive: (password: string) => Promise<void>;
  onPaymentRecorded: (message: string, receipt: any) => Promise<void>;
  onError: (msg: string) => void;
}

type PeriodPreset = 'this_month' | 'prev_month' | 'month_wise' | 'custom';

function getKolkataDateParts(): { year: number; month: number; day: number; iso: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === 'year')?.value || 2026);
  const m = Number(parts.find((p) => p.type === 'month')?.value || 1);
  const d = Number(parts.find((p) => p.type === 'day')?.value || 1);
  return {
    year: y,
    month: m,
    day: d,
    iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
  };
}

function getMonthBoundsISO(year: number, month1Based: number): { start: string; end: string } {
  const lastDay = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
  const ym = `${year}-${String(month1Based).padStart(2, '0')}`;
  return {
    start: `${ym}-01`,
    end: `${ym}-${String(lastDay).padStart(2, '0')}`,
  };
}

function useAnimatedNumber(target: number, durationMs = 700, disabled = false): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    if (disabled || !Number.isFinite(target)) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }
    const startVal = currentRef.current;
    const delta = target - startVal;
    if (Math.abs(delta) < 0.005) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }
    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + delta * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, disabled]);

  return display;
}

function formatInr(val: number | string | null | undefined): string {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminSalaryStudio({
  employees,
  todayISO,
  initialEmployeeId,
  onRateAdded,
  onUnlockSensitive,
  onPaymentRecorded,
  onError,
}: AdminSalaryStudioProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const kolkataNow = useMemo(() => getKolkataDateParts(), []);

  // Employee selection
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    initialEmployeeId || employees[0]?.id || ''
  );
  useEffect(() => {
    if (initialEmployeeId) {
      setSelectedEmpId(initialEmployeeId);
    } else if (!selectedEmpId && employees.length > 0) {
      setSelectedEmpId(employees[0].id);
    }
  }, [employees, selectedEmpId, initialEmployeeId]);

  // Period selection (default: This Month)
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('this_month');
  const [monthWise, setMonthWise] = useState<string>(
    `${kolkataNow.year}-${String(kolkataNow.month).padStart(2, '0')}`
  );
  const defaultThisMonthBounds = useMemo(
    () => getMonthBoundsISO(kolkataNow.year, kolkataNow.month),
    [kolkataNow.year, kolkataNow.month]
  );
  const [customFrom, setCustomFrom] = useState<string>(defaultThisMonthBounds.start);
  const [customTo, setCustomTo] = useState<string>(todayISO || defaultThisMonthBounds.end);

  // Calculation state
  const [calcLoading, setCalcLoading] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [bonusInput, setBonusInput] = useState('0');
  const [deductionsInput, setDeductionsInput] = useState('0');

  // Hourly rate config drawer
  const [showRateConfig, setShowRateConfig] = useState(false);
  const [rateHistory, setRateHistory] = useState<any[]>([]);
  const [newRate, setNewRate] = useState('');
  const [rateEffectiveFrom, setRateEffectiveFrom] = useState(todayISO);
  const [savingRate, setSavingRate] = useState(false);

  // Bank unlock inline
  const [unlockPw, setUnlockPw] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // Payment process state
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO);
  const [payMethod, setPayMethod] = useState<'UPI' | 'NEFT' | 'IMPS' | 'RTGS' | 'BANK_TRANSFER'>('NEFT');
  const [payUtr, setPayUtr] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);

  const activeBounds = useMemo((): { start: string; end: string } => {
    if (periodPreset === 'this_month') {
      return getMonthBoundsISO(kolkataNow.year, kolkataNow.month);
    }
    if (periodPreset === 'prev_month') {
      const py = kolkataNow.month === 1 ? kolkataNow.year - 1 : kolkataNow.year;
      const pm = kolkataNow.month === 1 ? 12 : kolkataNow.month - 1;
      return getMonthBoundsISO(py, pm);
    }
    if (periodPreset === 'month_wise' && /^\d{4}-\d{2}$/.test(monthWise)) {
      const [y, m] = monthWise.split('-').map(Number);
      return getMonthBoundsISO(y, m);
    }
    return { start: customFrom, end: customTo };
  }, [periodPreset, monthWise, customFrom, customTo, kolkataNow.year, kolkataNow.month]);

  const runCalculation = useCallback(
    async (empId: string, start: string, end: string) => {
      if (!empId || !start || !end) return;
      if (start > end) {
        onError('From Date cannot be after To Date.');
        return;
      }
      setCalcLoading(true);
      onError('');
      try {
        const res = await apiRequest<{ preview: any }>('/api/admin/payroll/calculate', {
          method: 'POST',
          body: {
            employeeId: empId,
            periodStart: start,
            periodEnd: end,
            bonus: Number(bonusInput || 0),
            deductions: Number(deductionsInput || 0),
            commitRecord: false,
          },
        });
        setPreview(res.preview);
        setPayAmount(String(res.preview?.finalPayableSalary ?? res.preview?.netSalary ?? '0.00'));
      } catch (err: any) {
        setPreview(null);
        onError(err?.message || 'Failed to calculate salary.');
      } finally {
        setCalcLoading(false);
      }
    },
    [bonusInput, deductionsInput, onError]
  );

  // Auto-calculate when employee or non-custom period changes
  useEffect(() => {
    if (!selectedEmpId) {
      setPreview(null);
      return;
    }
    if (periodPreset !== 'custom') {
      runCalculation(selectedEmpId, activeBounds.start, activeBounds.end);
    }
  }, [selectedEmpId, periodPreset, activeBounds.start, activeBounds.end, runCalculation]);

  // Load rate history when rate drawer is open or employee changes
  const loadRates = useCallback(async (empId: string) => {
    if (!empId) return;
    try {
      const res = await apiRequest<{ rates: any[] }>(`/api/admin/salary-rates/${empId}`);
      setRateHistory(res.rates || []);
    } catch {
      setRateHistory([]);
    }
  }, []);

  useEffect(() => {
    if (showRateConfig && selectedEmpId) {
      loadRates(selectedEmpId);
    }
  }, [showRateConfig, selectedEmpId, loadRates]);

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId || !newRate) return;
    setSavingRate(true);
    try {
      await onRateAdded(selectedEmpId, newRate, rateEffectiveFrom);
      setNewRate('');
      await loadRates(selectedEmpId);
      await runCalculation(selectedEmpId, activeBounds.start, activeBounds.end);
    } finally {
      setSavingRate(false);
    }
  };

  const handleUnlockBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPw) return;
    setUnlocking(true);
    try {
      await onUnlockSensitive(unlockPw);
      setUnlockPw('');
      await runCalculation(selectedEmpId, activeBounds.start, activeBounds.end);
    } finally {
      setUnlocking(false);
    }
  };

  const handleMarkAsPaid = async () => {
    if (!preview || !selectedEmpId) return;
    setSubmittingPay(true);
    onError('');
    try {
      const idempotencyKey = `MARKPAID_${selectedEmpId.slice(0, 8)}_${Date.now()}`;
      const res = await apiRequest<{ message: string; receipt: any }>(
        '/api/admin/payments/mark-paid',
        {
          method: 'POST',
          body: {
            employeeId: selectedEmpId,
            periodStart: preview.periodStart,
            periodEnd: preview.periodEnd,
            bonus: Number(bonusInput || 0),
            deductions: Number(deductionsInput || 0),
            idempotencyKey,
            paymentDate: payDate,
            paymentMethod: payMethod,
            transactionReference: payUtr.trim(),
            remarks: payRemarks.trim() || undefined,
            paymentAmount: payAmount,
            externalConfirmed: true,
          },
        }
      );
      setConfirmOpen(false);
      setPayUtr('');
      setPayRemarks('');
      await onPaymentRecorded(res.message, res.receipt);
      await runCalculation(selectedEmpId, preview.periodStart, preview.periodEnd);
    } catch (err: any) {
      setConfirmOpen(false);
      onError(err?.message || 'Failed to record salary payment.');
    } finally {
      setSubmittingPay(false);
    }
  };

  // Animated numbers
  const animEarned = useAnimatedNumber(Number(preview?.totalEarnedSalary || 0), 700, shouldReduceMotion);
  const animPaid = useAnimatedNumber(Number(preview?.previouslyPaidSalary || 0), 700, shouldReduceMotion);
  const animPayable = useAnimatedNumber(Number(preview?.finalPayableSalary || 0), 750, shouldReduceMotion);
  const animAdminHrs = useAnimatedNumber(Number(preview?.adminApprovedHours || 0), 650, shouldReduceMotion);

  const selectedEmployeeMeta = useMemo(
    () => employees.find((e) => e.id === selectedEmpId),
    [employees, selectedEmpId]
  );

  const payableNum = Number(preview?.finalPayableSalary || 0);
  const eligibleUnpaidHrs = Number(preview?.eligibleUnpaidHours || 0);
  const canSubmitPayment =
    Boolean(preview) &&
    payableNum > 0 &&
    eligibleUnpaidHrs > 0 &&
    payUtr.trim().length >= 3 &&
    Boolean(payDate) &&
    !submittingPay;

  return (
    <div className="space-y-5">
      {/* 1. Employee Selection & Salary Period Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Salary Calculation &amp; Payment Studio
            </h2>
            <p className="text-xs text-[#64748B]">
              Select an employee and salary period to compute Admin-approved unpaid hours and record external payouts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRateConfig((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showRateConfig ? 'Hide Rate Config' : 'Configure Hourly Rate'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {/* Employee Selector */}
          <div className="lg:col-span-5">
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Select Employee
            </label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] px-3.5 py-2.5 text-xs font-medium text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">Choose a registered employee…</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode}) — {emp.accountStatus || emp.employmentStatus || 'ACTIVE'}
                </option>
              ))}
            </select>
          </div>

          {/* Period Preset Pills */}
          <div className="lg:col-span-7 flex flex-wrap items-center gap-2 lg:justify-end">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {(
                [
                  ['this_month', 'This Month'],
                  ['prev_month', 'Previous Month'],
                  ['month_wise', 'Month Wise'],
                  ['custom', 'Custom Date Range'],
                ] as const
              ).map(([key, label]) => {
                const active = periodPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPeriodPreset(key)}
                    className={`relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active ? 'text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-salary-period-pill"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 280, damping: 30 }
                        }
                        className="absolute inset-0 -z-10 rounded-lg bg-[#1D4ED8] shadow-xs"
                      />
                    )}
                    {label}
                  </button>
                );
              })}
            </div>

            {periodPreset === 'month_wise' && (
              <input
                type="month"
                max={`${kolkataNow.year}-${String(kolkataNow.month).padStart(2, '0')}`}
                value={monthWise}
                onChange={(e) => setMonthWise(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
              />
            )}

            <button
              type="button"
              disabled={!selectedEmpId || calcLoading}
              onClick={() => runCalculation(selectedEmpId, activeBounds.start, activeBounds.end)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${calcLoading ? 'animate-spin' : ''}`} />
              <span>Recalculate</span>
            </button>
          </div>
        </div>

        {/* Custom Date Range + Optional Adjustments */}
        {periodPreset === 'custom' && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
          >
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                From Date
              </label>
              <input
                type="date"
                max={todayISO}
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                To Date
              </label>
              <input
                type="date"
                max={todayISO}
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                Bonus (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={bonusInput}
                onChange={(e) => setBonusInput(e.target.value)}
                className="w-28 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                Deductions (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={deductionsInput}
                onChange={(e) => setDeductionsInput(e.target.value)}
                className="w-28 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
              />
            </div>
            <button
              type="button"
              disabled={!selectedEmpId || !customFrom || !customTo || calcLoading}
              onClick={() => runCalculation(selectedEmpId, customFrom, customTo)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Calculate Salary</span>
            </button>
          </motion.div>
        )}

        {/* Collapsible Hourly Rate Configuration */}
        <AnimatePresence>
          {showRateConfig && selectedEmpId && (
            <motion.form
              initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleSaveRate}
              className="overflow-hidden rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">
                    Hourly Salary Rate Configuration · {selectedEmployeeMeta?.fullName}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Historical rates remain preserved for past work dates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRateConfig(false)}
                  className="text-xs text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                    New Hourly Rate (₹ / hr)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    placeholder="e.g. 650"
                    className="w-36 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                    Effective From
                  </label>
                  <input
                    type="date"
                    required
                    value={rateEffectiveFrom}
                    onChange={(e) => setRateEffectiveFrom(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingRate}
                  className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {savingRate ? 'Saving…' : 'Save Rate'}
                </button>
              </div>
              {rateHistory.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {rateHistory.map((r) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px]"
                    >
                      <strong className="text-[#0F172A]">{formatInr(r.hourlyRate)}/hr</strong>
                      <span className="text-[#64748B]">
                        ({r.effectiveFrom} → {r.effectiveTo || 'Present'})
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </motion.form>
          )}
        </AnimatePresence>
      </div>

      {/* Loading State */}
      {calcLoading && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 flex items-center justify-center gap-2 text-xs font-medium text-[#64748B]">
          <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
          <span>Calculating date-wise salary from PostgreSQL work logs…</span>
        </div>
      )}

      {/* 2. Employee Profile Strip + Salary Calculation Summary */}
      {!calcLoading && preview && (
        <motion.div
          key={`${preview.employeeId}-${preview.periodStart}-${preview.periodEnd}`}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="space-y-5"
        >
          {/* Employee Info & Summary Cards */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left 8 cols: Salary Calculation Summary */}
            <div className="xl:col-span-8 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-base font-bold text-[#0F172A]">
                      {preview.employeeName}
                    </h3>
                    <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                      {preview.employeeCode}
                    </span>
                    <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                      {preview.employmentStatus || 'ACTIVE'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Period: <strong className="text-[#0F172A]">{preview.periodStart}</strong> to{' '}
                    <strong className="text-[#0F172A]">{preview.periodEnd}</strong> · Manager:{' '}
                    <strong className="text-[#0F172A]">
                      {preview.reportingManager?.fullName || 'Unassigned'}
                    </strong>
                  </p>
                </div>

                {/* Prominent Final Payable Salary */}
                <div className="rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFC] px-4 py-2.5 text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
                    Final Payable Salary
                  </p>
                  <p className="font-heading text-2xl font-extrabold tabular-nums text-[#0F172A]">
                    {formatInr(animPayable)}
                  </p>
                </div>
              </div>

              {/* Hours & Rate Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Working Days</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#0F172A]">
                    {preview.totalWorkingDays ?? 0} days
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Submitted Hours</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#0F172A]">
                    {preview.totalSubmittedHours} hrs
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Manager-Approved</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#1D4ED8]">
                    {preview.managerApprovedHours} hrs
                  </p>
                </div>
                <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
                  <p className="text-[11px] font-medium text-[#047857]">Admin-Approved</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#047857]">
                    {animAdminHrs.toFixed(2)} hrs
                  </p>
                </div>
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-3">
                  <p className="text-[11px] font-medium text-[#B45309]">Pending Approval</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#B45309]">
                    {preview.pendingHours} hrs
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Applicable Hourly Rate</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#0F172A]">
                    {formatInr(preview.hourlyRate)}/hr
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Earned Salary</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#1D4ED8]">
                    {formatInr(animEarned)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Previously Paid</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-[#047857]">
                    {formatInr(animPaid)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs">
                <span className="text-[#475569]">
                  Unpaid Eligible Hours:{' '}
                  <strong className="text-[#0F172A]">{preview.eligibleUnpaidHours} hrs</strong> ·
                  Previously Paid Hours:{' '}
                  <strong className="text-[#047857]">{preview.previouslyPaidHours} hrs</strong>
                </span>
                <span className="font-semibold text-[#1D4ED8]">
                  Formula: Admin-Approved Unpaid Hours × Applicable Hourly Rate
                </span>
              </div>
            </div>

            {/* Right 4 cols: Bank Details & Mark Salary as Paid */}
            <div className="xl:col-span-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Salary Payment Process</span>
                </h3>
                {preview.bankDetails?.verificationStatus && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
                    <ShieldCheck className="w-3 h-3" />
                    {preview.bankDetails.verificationStatus}
                  </span>
                )}
              </div>

              {/* Bank Account Review */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
                <p className="text-[11px] font-bold uppercase text-[#64748B] flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Employee Bank Details</span>
                </p>
                {preview.bankDetails ? (
                  <>
                    <p className="font-semibold text-[#0F172A]">
                      {preview.bankDetails.accountHolderName} · {preview.bankDetails.bankName}
                    </p>
                    <p className="text-[#475569] font-mono text-[11px]">
                      A/C:{' '}
                      {preview.bankDetails.accountNumber || preview.bankDetails.accountMasked} ·
                      IFSC: {preview.bankDetails.ifscCode}
                    </p>
                    {!preview.sensitiveAccessVerified && !preview.bankDetails.accountNumber && (
                      <form onSubmit={handleUnlockBank} className="pt-1.5 flex items-center gap-1.5">
                        <input
                          type="password"
                          value={unlockPw}
                          onChange={(e) => setUnlockPw(e.target.value)}
                          placeholder="Admin password to reveal A/C"
                          className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px]"
                        />
                        <button
                          type="submit"
                          disabled={unlocking || !unlockPw}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                        >
                          <Lock className="w-3 h-3" />
                          <span>{unlocking ? '…' : 'Reveal'}</span>
                        </button>
                      </form>
                    )}
                  </>
                ) : (
                  <p className="text-amber-700">Bank details not submitted by employee yet.</p>
                )}
              </div>

              {/* External Payment Form */}
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                      Payment Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      readOnly
                      value={payAmount}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-bold text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                      Payment Date
                    </label>
                    <input
                      type="date"
                      max={todayISO}
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                    Payment Method
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as any)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                  >
                    <option value="UPI">UPI</option>
                    <option value="NEFT">NEFT</option>
                    <option value="IMPS">IMPS</option>
                    <option value="RTGS">RTGS</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                    Transaction Reference / UTR Number *
                  </label>
                  <input
                    type="text"
                    value={payUtr}
                    onChange={(e) => setPayUtr(e.target.value)}
                    placeholder="e.g. UTR4239018472"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                    Payment Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={payRemarks}
                    onChange={(e) => setPayRemarks(e.target.value)}
                    placeholder="Monthly salary settlement"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                  />
                </div>

                <button
                  type="button"
                  disabled={!canSubmitPayment}
                  onClick={() => setConfirmOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark Salary as Paid</span>
                </button>

                {payableNum <= 0 && (
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>No unpaid Admin-approved hours remaining in this period.</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 3. Date-Wise Breakdown Table */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#1D4ED8]" />
                <span>Date-Wise Work &amp; Salary Breakdown</span>
              </h3>
              <span className="text-[11px] text-[#64748B]">
                Showing {preview.dateWiseBreakdown?.length || 0} submitted entries in{' '}
                {preview.periodStart} – {preview.periodEnd}
              </span>
            </div>

            {preview.dateWiseBreakdown?.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Work Date</th>
                      <th className="py-2.5 px-3 font-semibold">Work Description</th>
                      <th className="py-2.5 px-3 font-semibold">Approved Hours</th>
                      <th className="py-2.5 px-3 font-semibold">Hourly Rate</th>
                      <th className="py-2.5 px-3 font-semibold">Calculated Amount</th>
                      <th className="py-2.5 px-3 font-semibold">Approval</th>
                      <th className="py-2.5 px-3 font-semibold">Payment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {preview.dateWiseBreakdown.map((row: any) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC]/80">
                        <td className="py-2.5 px-3 font-semibold whitespace-nowrap text-[#0F172A]">
                          {row.workDate}
                        </td>
                        <td className="py-2.5 px-3 max-w-xs truncate text-[#475569]">
                          {row.workDescription}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums font-medium text-[#0F172A]">
                          {row.approvedHours} hrs
                          {row.approvedHours === '0.00' && (
                            <span className="ml-1 text-[10px] text-[#64748B]">
                              ({row.hoursWorked}h sub)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[#475569]">
                          {row.hourlyRate ? `${formatInr(row.hourlyRate)}/hr` : 'Unset'}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums font-bold text-[#0F172A]">
                          {formatInr(row.calculatedAmount)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              row.approvalStatus === 'ADMIN_APPROVED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.approvalStatus.includes('REJECTED')
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {row.approvalStatus.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              row.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.paymentStatus === 'SALARY_CALCULATED'
                                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                  : 'bg-[#F1F5F9] text-[#475569]'
                            }`}
                          >
                            {row.paymentStatus.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
                No work logs found for {preview.employeeName} between {preview.periodStart} and{' '}
                {preview.periodEnd}.
              </p>
            )}
          </div>
        </motion.div>
      )}

      {/* 4. Confirmation Dialog before Marking Salary as Paid */}
      <AnimatePresence>
        {confirmOpen && preview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-heading text-base font-bold text-[#0F172A]">
                      Confirm External Salary Payment
                    </h4>
                    <p className="text-[11px] text-[#64748B]">
                      Records completed external payout &amp; generates PDF receipt
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Employee Name</span>
                  <span className="font-semibold text-[#0F172A]">
                    {preview.employeeName} ({preview.employeeCode})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Salary Period</span>
                  <span className="font-semibold text-[#0F172A]">
                    {preview.periodStart} to {preview.periodEnd}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Approved Unpaid Hours</span>
                  <span className="font-semibold text-[#0F172A]">
                    {preview.eligibleUnpaidHours} hrs
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Final Payable Amount</span>
                  <span className="font-bold text-[#1D4ED8]">{formatInr(payAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Transaction Ref / UTR</span>
                  <span className="font-mono font-semibold text-[#0F172A]">{payUtr.trim()}</span>
                </div>
              </div>

              <p className="text-[11px] text-[#64748B] flex items-start gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>
                  This does not initiate a live bank transfer. It records your completed external{' '}
                  {payMethod} transfer, locks the work logs as Paid, notifies the employee, and generates a PDF receipt.
                </span>
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submittingPay}
                  onClick={() => setConfirmOpen(false)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingPay}
                  onClick={handleMarkAsPaid}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {submittingPay ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <IndianRupee className="w-3.5 h-3.5" />
                  )}
                  <span>{submittingPay ? 'Recording…' : 'Confirm & Mark as Paid'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
