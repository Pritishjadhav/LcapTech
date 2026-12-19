import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserX,
  Wallet,
} from 'lucide-react';

interface SignaturePearlOverviewProps {
  employeeName: string;
  todayISO: string;
  overview: any;
  loadingOverview: boolean;
  globalPeriod: 'this_month' | 'all' | 'month' | 'custom';
  globalMonth: string;
  globalFrom: string;
  globalTo: string;
  globalFilterErr: string;
  onSelectPeriod: (mode: 'this_month' | 'all' | 'month' | 'custom') => void;
  onChangeMonth: (month: string) => void;
  onChangeFrom: (from: string) => void;
  onChangeTo: (to: string) => void;
  onResetFilter: () => void;
  onRefresh: () => void;
  onOpenProfile: () => void;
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
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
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

function getKolkataGreeting(): string {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).format(new Date());
  const h = Number(hourStr === '24' ? '0' : hourStr);
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function formatInrAnimated(val: number): string {
  const safeVal = Number.isFinite(val) ? val : 0;
  return `₹${safeVal.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getInitials(name: string): string {
  return (name || 'TM')
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function SignaturePearlOverview({
  employeeName,
  todayISO,
  overview,
  loadingOverview,
  globalPeriod,
  globalMonth,
  globalFrom,
  globalTo,
  globalFilterErr,
  onSelectPeriod,
  onChangeMonth,
  onChangeFrom,
  onChangeTo,
  onResetFilter,
  onRefresh,
  onOpenProfile,
}: SignaturePearlOverviewProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const easeCurve = [0.22, 1, 0.36, 1] as const;

  const firstName = (employeeName || 'Team Member').trim().split(/\s+/)[0];
  const greeting = getKolkataGreeting();
  const employeeCode = overview?.profileSummary?.employeeCode || '';
  const designation = overview?.profileSummary?.designation || 'Team Member';
  const profilePhotoUrl = overview?.profileSummary?.profilePhotoUrl || '';
  const accountStatus: string = overview?.accountStatus || 'ACTIVE';
  const initials = getInitials(employeeName);

  const formattedToday = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const earnedNum = Number(overview?.metrics?.totalSalaryEarned || 0);
  const paidNum = Number(overview?.metrics?.totalPaidSalary || 0);
  const pendingNum = Number(overview?.metrics?.pendingSalaryBalance || 0);

  const totalHrsNum = Number(overview?.metrics?.totalWorkingHours || 0);
  const approvedHrsNum = Number(overview?.metrics?.approvedHours || 0);
  const pendingHrsNum = Number(overview?.metrics?.pendingApprovalHours || 0);

  const animEarned = useAnimatedNumber(earnedNum, 700, shouldReduceMotion);
  const animPaid = useAnimatedNumber(paidNum, 700, shouldReduceMotion);
  const animPending = useAnimatedNumber(pendingNum, 700, shouldReduceMotion);
  const animTotalHrs = useAnimatedNumber(totalHrsNum, 700, shouldReduceMotion);
  const animApprovedHrs = useAnimatedNumber(approvedHrsNum, 700, shouldReduceMotion);
  const animPendingHrs = useAnimatedNumber(pendingHrsNum, 700, shouldReduceMotion);

  const settlementPercent =
    earnedNum > 0 ? Math.min(100, Math.round((paidNum / earnedNum) * 100)) : 0;
  const approvedRatio =
    totalHrsNum > 0 ? Math.min(100, Math.round((approvedHrsNum / totalHrsNum) * 100)) : 0;

  const profilePct = Math.min(
    100,
    Math.max(0, Number(overview?.profileSummary?.profileCompletionPercent ?? 0))
  );
  const manager = overview?.profileSummary?.reportingManager;

  const paymentStatus =
    earnedNum <= 0
      ? {
          text: 'No Earnings',
          cls: 'border-slate-200 bg-white/80 text-slate-600',
          dot: 'bg-slate-400',
        }
      : pendingNum <= 0
        ? {
            text: 'Fully Settled',
            cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
            dot: 'bg-emerald-500',
          }
        : paidNum > 0
          ? {
              text: 'Partially Settled',
              cls: 'border-sky-200 bg-sky-50 text-sky-700',
              dot: 'bg-sky-500',
            }
          : {
              text: 'Payment Pending',
              cls: 'border-amber-200 bg-amber-50 text-amber-800',
              dot: 'bg-amber-500',
            };

  // Circular SVG ring geometry
  const ringRadius = 50;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - approvedRatio / 100);

  return (
    <div className="space-y-4">
      {/* ROW 1: Full-Width Employee Welcome Banner & Date Filters */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, ease: easeCurve }}
        className="relative overflow-hidden rounded-2xl border border-[#DBEAFE] bg-gradient-to-r from-[#F0F7FF] via-white to-[#F5F3FF] px-4 py-4 sm:px-6 sm:py-5 shadow-[0_4px_24px_-6px_rgba(37,99,235,0.08)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#DBEAFE]/50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/3 -bottom-14 h-36 w-36 rounded-full bg-[#EDE9FE]/55 blur-3xl"
        />

        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt={employeeName}
                className="h-14 w-14 rounded-2xl border-2 border-white object-cover shadow-sm shrink-0"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white bg-[#DBEAFE] font-heading text-base font-bold text-[#1D4ED8] shadow-sm shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#EDE9FE] text-[#7C3AED]">
                  <Sparkles className="h-3 w-3" />
                </span>
                <span className="font-medium">{formattedToday}</span>
              </div>
              <h2 className="mt-0.5 font-heading text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] truncate">
                {greeting}, {firstName}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#475569]">
                <span className="font-semibold text-[#1D4ED8]">{designation}</span>
                {employeeCode && (
                  <>
                    <span className="text-[#CBD5E1]">•</span>
                    <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                      {employeeCode}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Date Filters inside Welcome Banner */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white/90 p-1.5 shadow-2xs w-full xl:w-auto">
            <span className="hidden sm:inline-flex pl-1.5 text-[#2563EB]" aria-hidden="true">
              <Calendar className="w-4 h-4" />
            </span>

            <div className="relative grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 gap-0.5 sm:gap-0">
              {(
                [
                  ['this_month', 'This Month'],
                  ['all', 'All Time'],
                  ['month', 'Month Wise'],
                  ['custom', 'Custom Range'],
                ] as const
              ).map(([mode, label]) => {
                const active = globalPeriod === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSelectPeriod(mode)}
                    className={`relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ${
                      active ? 'text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="overview-filter-pill"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 280, damping: 30 }
                        }
                        className="absolute inset-0 -z-10 rounded-lg bg-[#2563EB] shadow-2xs"
                      />
                    )}
                    {label}
                  </button>
                );
              })}
            </div>

            {globalPeriod === 'month' && (
              <input
                type="month"
                max={todayISO.slice(0, 7)}
                value={globalMonth}
                onChange={(e) => onChangeMonth(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A]"
              />
            )}

            {globalPeriod === 'custom' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  max={todayISO}
                  value={globalFrom}
                  onChange={(e) => onChangeFrom(e.target.value)}
                  aria-label="From Date"
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A]"
                />
                <span className="text-xs text-[#64748B]">to</span>
                <input
                  type="date"
                  max={todayISO}
                  value={globalTo}
                  onChange={(e) => onChangeTo(e.target.value)}
                  aria-label="To Date"
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A]"
                />
              </div>
            )}

            {globalPeriod !== 'this_month' && (
              <button
                type="button"
                onClick={onResetFilter}
                className="rounded-xl bg-[#EDE9FE] px-2.5 py-1.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#DDD6FE] transition-colors"
              >
                Reset
              </button>
            )}

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#93C5FD] hover:text-[#1D4ED8] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </motion.section>

      {globalFilterErr && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {globalFilterErr}
        </div>
      )}

      {/* ROW 2: Three Separate Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Total Salary Earned (Soft Sky-Blue) */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.05, ease: easeCurve }}
          className="relative overflow-hidden rounded-2xl border border-[#BFDBFE] bg-[#F0F7FF] p-5 shadow-2xs transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#DBEAFE]/70"
          />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1E40AF]/80">
                Total Salary Earned
              </p>
              <p className="mt-2 font-heading text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F172A] tabular-nums">
                {loadingOverview ? '—' : formatInrAnimated(animEarned)}
              </p>
              <p className="mt-1.5 text-xs text-[#475569]">
                Admin-approved earnings for selected period
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#BFDBFE] bg-white text-[#1D4ED8] shadow-2xs shrink-0">
              <IndianRupee className="h-5 w-5" />
            </span>
          </div>
        </motion.div>

        {/* Card 2: Total Paid Salary (Soft Mint-Green) */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.1, ease: easeCurve }}
          className="relative overflow-hidden rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 shadow-2xs transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#D1FAE5]/70"
          />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                Total Paid Salary
              </p>
              <p className="mt-2 font-heading text-2xl sm:text-[28px] font-bold tracking-tight text-[#065F46] tabular-nums">
                {loadingOverview ? '—' : formatInrAnimated(animPaid)}
              </p>
              <p className="mt-1.5 text-xs text-[#047857]/85">
                Confirmed salary disbursed to bank
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#A7F3D0] bg-white text-[#059669] shadow-2xs shrink-0">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
        </motion.div>

        {/* Card 3: Pending Salary Balance (Soft Amber) */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.15, ease: easeCurve }}
          className="relative overflow-hidden rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5 shadow-2xs transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#FEF3C7]/80"
          />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                Pending Salary Balance
              </p>
              <p className="mt-2 font-heading text-2xl sm:text-[28px] font-bold tracking-tight text-[#78350F] tabular-nums">
                {loadingOverview ? '—' : formatInrAnimated(animPending)}
              </p>
              <div className="mt-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${paymentStatus.cls}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${paymentStatus.dot}`} />
                  {paymentStatus.text}
                </span>
              </div>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FDE68A] bg-white text-[#D97706] shadow-2xs shrink-0">
              <CreditCard className="h-5 w-5" />
            </span>
          </div>
        </motion.div>
      </div>

      {/* ROW 3: Two Separate Cards — Salary Settlement Progress & Working Hours Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 4: Salary Settlement Progress */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.18, ease: easeCurve }}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4"
        >
          {loadingOverview ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-4 w-44 rounded bg-[#E2E8F0]" />
              <div className="grid grid-cols-3 gap-3">
                <div className="h-14 rounded-xl bg-[#F8FAFC]" />
                <div className="h-14 rounded-xl bg-[#F8FAFC]" />
                <div className="h-14 rounded-xl bg-[#F8FAFC]" />
              </div>
              <div className="h-3 w-full rounded-full bg-[#F1F5F9]" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <IndianRupee className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                      Salary Settlement Progress
                    </h3>
                    <p className="text-[11px] text-[#64748B]">
                      Period payout ratio &amp; remaining balance
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${paymentStatus.cls}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${paymentStatus.dot}`} />
                  {paymentStatus.text}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Earned</p>
                  <p className="mt-1 font-heading text-sm font-bold text-[#0F172A] tabular-nums">
                    {formatInrAnimated(animEarned)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#A7F3D0]/70 bg-[#ECFDF5]/60 p-3">
                  <p className="text-[11px] font-medium text-[#047857]">Total Paid</p>
                  <p className="mt-1 font-heading text-sm font-bold text-[#065F46] tabular-nums">
                    {formatInrAnimated(animPaid)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#FDE68A]/80 bg-[#FFFBEB]/70 p-3">
                  <p className="text-[11px] font-medium text-[#B45309]">Remaining</p>
                  <p className="mt-1 font-heading text-sm font-bold text-[#78350F] tabular-nums">
                    {formatInrAnimated(animPending)}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-[#64748B]">Settlement Percentage</span>
                  <span className="font-heading font-bold text-[#0F172A] tabular-nums">
                    {settlementPercent}%
                  </span>
                </div>
                <div className="h-3 w-full rounded-full overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]">
                  <motion.div
                    initial={shouldReduceMotion ? false : { width: 0 }}
                    animate={{ width: `${settlementPercent}%` }}
                    transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.85, ease: easeCurve }}
                    className="h-full rounded-full"
                    style={{
                      background: 'linear-gradient(90deg, #2563EB 0%, #10B981 100%)',
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </motion.section>

        {/* Card 5: Working Hours Overview with Circular Progress */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.22, ease: easeCurve }}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4"
        >
          {loadingOverview ? (
            <div className="flex items-center gap-5 animate-pulse">
              <div className="h-28 w-28 rounded-full bg-[#EFF6FF] shrink-0" />
              <div className="flex-1 space-y-3">
                <div className="h-4 w-36 rounded bg-[#E2E8F0]" />
                <div className="h-4 w-full rounded bg-[#F8FAFC]" />
                <div className="h-4 w-full rounded bg-[#F8FAFC]" />
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                      Working Hours Overview
                    </h3>
                    <p className="text-[11px] text-[#64748B]">
                      Approval progress for logged work hours
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-[#DBEAFE] bg-[#F0F7FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
                  {approvedRatio}% Approved
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-5">
                {/* Circular Progress Ring */}
                <div className="relative flex h-32 w-32 items-center justify-center shrink-0">
                  <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                    <circle
                      cx="60"
                      cy="60"
                      r={ringRadius}
                      fill="none"
                      stroke="#EFF6FF"
                      strokeWidth="10"
                    />
                    <motion.circle
                      cx="60"
                      cy="60"
                      r={ringRadius}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      initial={
                        shouldReduceMotion ? false : { strokeDashoffset: ringCircumference }
                      }
                      animate={{ strokeDashoffset: ringOffset }}
                      transition={
                        shouldReduceMotion ? { duration: 0 } : { duration: 0.9, ease: easeCurve }
                      }
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-heading text-2xl font-bold text-[#0F172A] tabular-nums">
                      {approvedRatio}%
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Approved
                    </span>
                  </div>
                </div>

                {/* Breakdown Metrics */}
                <div className="w-full flex-1 space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-[#DBEAFE] bg-[#F0F7FF]/70 px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#1E3A8A]">
                      <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                      Total Working Hours
                    </span>
                    <span className="font-heading text-sm font-bold text-[#0F172A] tabular-nums">
                      {animTotalHrs.toFixed(2)} hrs
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[#A7F3D0]/80 bg-[#ECFDF5]/70 px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#065F46]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                      Admin Approved Hours
                    </span>
                    <span className="font-heading text-sm font-bold text-[#065F46] tabular-nums">
                      {animApprovedHrs.toFixed(2)} hrs
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[#FDE68A]/90 bg-[#FFFBEB]/80 px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#92400E]">
                      <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                      Pending Approval Hours
                    </span>
                    <span className="font-heading text-sm font-bold text-[#92400E] tabular-nums">
                      {animPendingHrs.toFixed(2)} hrs
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </motion.section>
      </div>

      {/* ROW 4: Two Separate Cards — Profile Completion & Reporting Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 6: Profile Completion & Account Status (Pastel Lavender) */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.25, ease: easeCurve }}
          className="rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] via-white to-[#FAF5FF] p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {profilePhotoUrl ? (
                <img
                  src={profilePhotoUrl}
                  alt={employeeName}
                  className="h-11 w-11 rounded-xl border border-[#DDD6FE] object-cover shrink-0"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-white font-heading text-xs font-bold text-[#6D28D9] shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5B21B6]/80">
                  Profile Completion &amp; Account Status
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="font-heading text-xl font-bold text-[#0F172A] tabular-nums">
                    {profilePct}%
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      accountStatus === 'ACTIVE'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {accountStatus === 'ACTIVE'
                      ? 'Verified by Admin'
                      : accountStatus.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-xl border border-[#C4B5FD] bg-white px-3.5 py-2 text-xs font-semibold text-[#5B21B6] hover:bg-[#EDE9FE] transition-colors shrink-0"
            >
              View Profile
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-[#64748B] mb-1.5">
              <span>Profile Completeness</span>
              <span className="font-semibold text-[#5B21B6] tabular-nums">{profilePct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden border border-[#DDD6FE] bg-white">
              <motion.div
                initial={shouldReduceMotion ? false : { width: 0 }}
                animate={{ width: `${profilePct}%` }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.85, ease: easeCurve }}
                className="h-full rounded-full"
                style={{ background: 'linear-gradient(90deg, #7C3AED 0%, #3B82F6 100%)' }}
              />
            </div>
          </div>
        </motion.section>

        {/* Card 7: Reporting Manager (White & Soft-Blue) */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.28, ease: easeCurve }}
          className="rounded-2xl border border-[#DBEAFE] bg-gradient-to-br from-white to-[#F0F7FF] p-5 sm:p-6 shadow-2xs flex items-center justify-between gap-4"
        >
          {manager ? (
            <>
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#BFDBFE] bg-white font-heading text-sm font-bold text-[#1D4ED8] shadow-2xs shrink-0">
                  {getInitials(manager.fullName)}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Reporting Manager
                  </p>
                  <p className="mt-0.5 font-heading text-base font-bold text-[#0F172A] truncate">
                    {manager.fullName}
                  </p>
                  <p className="text-xs text-[#475569] truncate">
                    {manager.designation || 'Manager'}
                    {manager.department ? ` · ${manager.department}` : ''}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 shrink-0">
                <UserCheck className="h-3.5 w-3.5" />
                Assigned
              </span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-[#94A3B8] shrink-0">
                  <UserX className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Reporting Manager
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">Not Assigned</p>
                  <p className="text-xs text-[#64748B]">
                    Pending Administrator manager assignment
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 shrink-0">
                Not Assigned
              </span>
            </>
          )}
        </motion.section>
      </div>
    </div>
  );
}
