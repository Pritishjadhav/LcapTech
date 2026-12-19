import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  RefreshCw,
  Shield,
  Sparkles,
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

function useAnimatedNumber(target: number, durationMs = 800, disabled = false): number {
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
      // cubic-bezier(0.22, 1, 0.36, 1) ease-out approximation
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

  const firstName = (employeeName || 'Team Member').trim().split(/\s+/)[0];
  const greeting = getKolkataGreeting();
  const employeeCode = overview?.profileSummary?.employeeCode || '';
  const designation = overview?.profileSummary?.designation || 'Team Member';
  const profilePhotoUrl = overview?.profileSummary?.profilePhotoUrl || '';
  const accountStatus: string = overview?.accountStatus || 'ACTIVE';
  const initials = (employeeName || 'TM')
    .trim()
    .split(/\s+/)
    .map((n: string) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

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

  const animEarned = useAnimatedNumber(earnedNum, 800, shouldReduceMotion);
  const animPaid = useAnimatedNumber(paidNum, 800, shouldReduceMotion);
  const animPending = useAnimatedNumber(pendingNum, 800, shouldReduceMotion);
  const animTotalHrs = useAnimatedNumber(totalHrsNum, 800, shouldReduceMotion);
  const animApprovedHrs = useAnimatedNumber(approvedHrsNum, 800, shouldReduceMotion);
  const animPendingHrs = useAnimatedNumber(pendingHrsNum, 800, shouldReduceMotion);

  const settlementPercent =
    earnedNum > 0 ? Math.min(100, Math.round((paidNum / earnedNum) * 100)) : 0;
  const approvedRatio =
    totalHrsNum > 0 ? Math.min(100, Math.round((approvedHrsNum / totalHrsNum) * 100)) : 0;
  const pendingRatio =
    totalHrsNum > 0 ? Math.min(100, Math.round((pendingHrsNum / totalHrsNum) * 100)) : 0;

  const profilePct = Number(overview?.profileSummary?.profileCompletionPercent ?? 0);
  const manager = overview?.profileSummary?.reportingManager;

  const easePearl = [0.22, 1, 0.36, 1] as const;

  const paymentStatusLabel =
    earnedNum <= 0
      ? { text: 'No Earnings', bg: '#F8F9FC', color: '#748196', border: '#E9ECF3' }
      : pendingNum <= 0
        ? { text: 'Fully Settled', bg: '#ECF8F3', color: '#369C80', border: '#CBECE0' }
        : paidNum > 0
          ? { text: 'Partially Settled', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' }
          : { text: 'Payment Pending', bg: '#FFF7E9', color: '#B45309', border: '#FDE6BD' };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.55, ease: easePearl }}
      className="space-y-[18px]"
    >
      {/* 1. Pearl Welcome & Filter Strip */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion ? { duration: 0 } : { duration: 0.55, delay: 0.04, ease: easePearl }
        }
        style={{
          backgroundColor: '#FFFFFF',
          borderColor: '#E9ECF3',
          boxShadow: '0 4px 24px -6px rgba(38, 53, 77, 0.05), inset 0 1px 0 rgba(255,255,255,0.9)',
        }}
        className="relative overflow-hidden rounded-[18px] border px-3.5 py-3.5 sm:px-6 sm:py-4"
      >
        {/* Subtle Pastel Blue & Lavender Ambient Glow */}
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.8, ease: easePearl }}
          className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full blur-3xl"
          style={{ backgroundColor: '#EDF5FF' }}
        />
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={
            shouldReduceMotion ? { duration: 0 } : { duration: 0.9, delay: 0.1, ease: easePearl }
          }
          className="pointer-events-none absolute right-8 -bottom-16 h-44 w-44 rounded-full blur-3xl"
          style={{ backgroundColor: '#F3F0FF' }}
        />

        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt={employeeName}
                className="h-12 w-12 rounded-2xl border border-[#DCE8FD] object-cover shrink-0 shadow-2xs"
              />
            ) : (
              <div
                style={{ backgroundColor: '#EDF5FF', color: '#5275D8', borderColor: '#DCE8FD' }}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border font-heading text-sm font-bold shrink-0"
              >
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <motion.span
                  initial={shouldReduceMotion ? false : { scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, ease: easePearl }}
                  style={{ backgroundColor: '#F3F0FF', color: '#9B8CE3' }}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-md"
                >
                  <Sparkles className="w-3 h-3" />
                </motion.span>
                <span className="text-xs font-medium text-[#748196]">{formattedToday}</span>
              </div>

              <h2 className="mt-1 font-heading text-xl sm:text-2xl font-bold tracking-tight text-[#26354D] truncate">
                {greeting}, {firstName}
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] truncate">
                {designation}
                {employeeCode ? ` · ${employeeCode}` : ''}
              </p>
            </div>
          </div>

          {/* Compact Segmented Date Filter */}
          <div
            style={{ backgroundColor: '#FCFCFE', borderColor: '#E9ECF3' }}
            className="flex flex-wrap items-center gap-2 rounded-2xl border p-1.5 w-full xl:w-auto self-start xl:self-center"
          >
            <span className="hidden sm:inline-flex pl-1.5 text-[#5275D8]" aria-hidden="true">
              <Calendar className="w-4 h-4" />
            </span>

            <div
              style={{ backgroundColor: '#F8F9FC', borderColor: '#E9ECF3' }}
              className="relative grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl border p-0.5 gap-0.5 sm:gap-0"
            >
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
                      active ? 'text-white' : 'text-[#748196] hover:text-[#26354D]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="pearl-filter-pill"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 260, damping: 30 }
                        }
                        style={{ backgroundColor: '#5275D8' }}
                        className="absolute inset-0 -z-10 rounded-lg shadow-xs"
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
                className="rounded-xl border border-[#E9ECF3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#26354D]"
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
                  className="rounded-xl border border-[#E9ECF3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#26354D]"
                />
                <span className="text-xs text-[#748196]">to</span>
                <input
                  type="date"
                  max={todayISO}
                  value={globalTo}
                  onChange={(e) => onChangeTo(e.target.value)}
                  aria-label="To Date"
                  className="rounded-xl border border-[#E9ECF3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#26354D]"
                />
              </div>
            )}

            {globalPeriod !== 'this_month' && (
              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                onClick={onResetFilter}
                style={{ backgroundColor: '#F3F0FF', color: '#5275D8' }}
                className="rounded-xl px-2.5 py-1.5 text-xs font-semibold hover:brightness-95 transition-all duration-200"
              >
                Reset
              </motion.button>
            )}

            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9ECF3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#748196] hover:text-[#5275D8] hover:border-[#5275D8]/30 transition-colors duration-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </motion.button>
          </div>
        </div>
      </motion.section>

      {globalFilterErr && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {globalFilterErr}
        </div>
      )}

      {/* 2. Asymmetric Main Dashboard: 60% Financial Overview | 40% Working Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[18px] items-stretch">
        {/* Financial Overview (7/12 ≈ 58-60%) */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion ? { duration: 0 } : { duration: 0.55, delay: 0.1, ease: easePearl }
          }
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: '#E9ECF3',
            boxShadow:
              '0 6px 26px -8px rgba(38, 53, 77, 0.06), inset 0 1px 0 rgba(255,255,255,0.95)',
          }}
          className="lg:col-span-7 rounded-[20px] border p-5 sm:p-6 flex flex-col justify-between hover:-translate-y-0.5 transition-transform duration-250"
        >
          {loadingOverview ? (
            <div className="space-y-5 animate-pulse">
              <div className="flex justify-between">
                <div className="h-3.5 w-32 rounded bg-[#E9ECF3]" />
                <div className="h-5 w-24 rounded-full bg-[#EDF5FF]" />
              </div>
              <div className="h-10 w-48 rounded bg-[#EDF5FF]" />
              <div className="h-px bg-[#E9ECF3]" />
              <div className="grid grid-cols-2 gap-4">
                <div className="h-14 rounded bg-[#F8F9FC]" />
                <div className="h-14 rounded bg-[#F8F9FC]" />
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#F8F9FC]" />
            </div>
          ) : (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: '#EDF5FF', color: '#5275D8' }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                    >
                      <IndianRupee className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#748196]">
                      Financial Overview
                    </span>
                  </div>
                  <span
                    style={{
                      backgroundColor: paymentStatusLabel.bg,
                      color: paymentStatusLabel.color,
                      borderColor: paymentStatusLabel.border,
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  >
                    <span
                      style={{ backgroundColor: paymentStatusLabel.color }}
                      className="h-1.5 w-1.5 rounded-full"
                    />
                    {paymentStatusLabel.text}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-medium text-[#748196]">Total Salary Earned</p>
                  <p className="mt-1 font-heading text-[32px] sm:text-[38px] font-bold leading-tight tracking-tight text-[#26354D] tabular-nums">
                    {formatInrAnimated(animEarned)}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E9ECF3] grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-0">
                <div className="sm:pr-5 sm:border-r sm:border-[#E9ECF3]">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: '#ECF8F3', color: '#369C80' }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-medium text-[#748196]">Total Paid Salary</span>
                  </div>
                  <p className="mt-1.5 font-heading text-2xl sm:text-[26px] font-bold text-[#369C80] tabular-nums">
                    {formatInrAnimated(animPaid)}
                  </p>
                </div>

                <div className="sm:pl-5">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: '#FFF7E9', color: '#B45309' }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-medium text-[#748196]">
                      Pending Salary Balance
                    </span>
                  </div>
                  <p className="mt-1.5 font-heading text-2xl sm:text-[26px] font-bold text-[#26354D] tabular-nums">
                    {formatInrAnimated(animPending)}
                  </p>
                </div>
              </div>

              {/* Settlement Progress Visualization */}
              <div className="mt-5 pt-4 border-t border-[#E9ECF3]">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-[#748196]">Settlement Progress</span>
                  <span className="font-semibold text-[#26354D] tabular-nums">
                    {settlementPercent}% settled
                  </span>
                </div>
                <div
                  style={{ backgroundColor: '#F8F9FC' }}
                  className="h-2.5 w-full rounded-full overflow-hidden border border-[#E9ECF3]"
                >
                  <motion.div
                    initial={shouldReduceMotion ? false : { width: 0 }}
                    animate={{ width: `${settlementPercent}%` }}
                    transition={
                      shouldReduceMotion ? { duration: 0 } : { duration: 1, ease: easePearl }
                    }
                    className="h-full rounded-full"
                    style={{
                      background: 'linear-gradient(90deg, #5275D8 0%, #369C80 100%)',
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </motion.section>

        {/* Working Hours (5/12 ≈ 40-42%) */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion ? { duration: 0 } : { duration: 0.55, delay: 0.16, ease: easePearl }
          }
          style={{
            backgroundColor: '#FCFCFE',
            borderColor: '#E9ECF3',
            boxShadow:
              '0 6px 26px -8px rgba(38, 53, 77, 0.05), inset 0 1px 0 rgba(255,255,255,0.95)',
          }}
          className="lg:col-span-5 rounded-[20px] border p-5 sm:p-6 flex flex-col justify-between hover:-translate-y-0.5 transition-transform duration-250"
        >
          {loadingOverview ? (
            <div className="space-y-5 animate-pulse">
              <div className="h-3.5 w-28 rounded bg-[#E9ECF3]" />
              <div className="h-9 w-36 rounded bg-[#EDF5FF]" />
              <div className="h-px bg-[#E9ECF3]" />
              <div className="h-12 rounded bg-[#FFFFFF]" />
              <div className="h-12 rounded bg-[#FFFFFF]" />
            </div>
          ) : (
            <>
              <div>
                <div className="flex items-center gap-2">
                  <span
                    style={{ backgroundColor: '#EDF5FF', color: '#5275D8' }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                  >
                    <Clock className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#748196]">
                    Working Hours
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-medium text-[#748196]">Total Working Hours</p>
                  <p className="mt-1 font-heading text-[28px] sm:text-[32px] font-bold leading-tight tracking-tight text-[#26354D] tabular-nums">
                    {animTotalHrs.toFixed(2)}{' '}
                    <span className="text-sm font-semibold text-[#748196]">hrs</span>
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E9ECF3] space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#26354D]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#369C80]" />
                      Admin Approved Hours
                    </span>
                    <span className="font-heading text-base font-bold text-[#369C80] tabular-nums">
                      {animApprovedHrs.toFixed(2)} hrs{' '}
                      <span className="text-xs font-semibold text-[#748196]">({approvedRatio}%)</span>
                    </span>
                  </div>
                  <div
                    style={{ backgroundColor: '#EDF5FF' }}
                    className="h-2 w-full rounded-full overflow-hidden"
                  >
                    <motion.div
                      initial={shouldReduceMotion ? false : { width: 0 }}
                      animate={{ width: `${approvedRatio}%` }}
                      transition={
                        shouldReduceMotion ? { duration: 0 } : { duration: 1, ease: easePearl }
                      }
                      style={{ backgroundColor: '#369C80' }}
                      className="h-full rounded-full"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#26354D]">
                      <Clock className="w-3.5 h-3.5 text-[#9B8CE3]" />
                      Pending Approval Hours
                    </span>
                    <span className="font-heading text-base font-bold text-[#26354D] tabular-nums">
                      {animPendingHrs.toFixed(2)} hrs{' '}
                      <span className="text-xs font-semibold text-[#748196]">({pendingRatio}%)</span>
                    </span>
                  </div>
                  <div
                    style={{ backgroundColor: '#F3F0FF' }}
                    className="h-2 w-full rounded-full overflow-hidden"
                  >
                    <motion.div
                      initial={shouldReduceMotion ? false : { width: 0 }}
                      animate={{ width: `${pendingRatio}%` }}
                      transition={
                        shouldReduceMotion ? { duration: 0 } : { duration: 1, ease: easePearl }
                      }
                      style={{ backgroundColor: '#9B8CE3' }}
                      className="h-full rounded-full"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </motion.section>
      </div>

      {/* 3. Employment Information Horizontal Panel */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion ? { duration: 0 } : { duration: 0.55, delay: 0.22, ease: easePearl }
        }
        style={{
          backgroundColor: '#FFFFFF',
          borderColor: '#E9ECF3',
          boxShadow: '0 4px 20px -6px rgba(38, 53, 77, 0.05), inset 0 1px 0 rgba(255,255,255,0.9)',
        }}
        className="rounded-[18px] border p-5 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
      >
        {/* Profile Completion & KYC */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                style={{ backgroundColor: '#F3F0FF', color: '#9B8CE3' }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
              >
                <Shield className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#748196]">
                  Profile Completion &amp; Account Status
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="font-heading text-xl font-bold text-[#26354D] tabular-nums">
                    {profilePct}%
                  </span>
                  <span
                    style={{
                      backgroundColor: accountStatus === 'ACTIVE' ? '#ECF8F3' : '#FFF7E9',
                      color: accountStatus === 'ACTIVE' ? '#369C80' : '#B45309',
                    }}
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  >
                    {accountStatus === 'ACTIVE'
                      ? 'Verified by Admin'
                      : accountStatus.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              onClick={onOpenProfile}
              style={{ backgroundColor: '#EDF5FF', color: '#5275D8' }}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold hover:brightness-95 transition-all duration-200"
            >
              {profilePct < 100 ? 'Complete Profile' : 'View Profile'}
            </motion.button>
          </div>

          <div
            style={{ backgroundColor: '#F8F9FC' }}
            className="h-2 w-full rounded-full overflow-hidden border border-[#E9ECF3]"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { width: 0 }}
              animate={{ width: `${profilePct}%` }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 1, ease: easePearl }}
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, #5275D8 0%, #9B8CE3 100%)' }}
            />
          </div>
        </div>

        {/* Vertical Divider */}
        <div
          aria-hidden="true"
          className="hidden lg:flex lg:col-span-1 justify-center self-stretch py-1"
        >
          <div className="w-px h-full bg-[#E9ECF3]" />
        </div>

        {/* Reporting Manager */}
        <div className="lg:col-span-5 flex items-center justify-between gap-4 pt-4 border-t border-[#E9ECF3] lg:pt-0 lg:border-t-0">
          {manager ? (
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                style={{ backgroundColor: '#EDF5FF', color: '#5275D8', borderColor: '#DCE8FD' }}
                className="flex h-11 w-11 items-center justify-center rounded-xl border font-heading text-sm font-bold shrink-0"
              >
                {manager.fullName
                  .split(' ')
                  .map((n: string) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#748196]">
                  Reporting Manager
                </p>
                <p className="text-sm font-bold text-[#26354D] truncate">{manager.fullName}</p>
                <p className="text-xs text-[#748196] truncate">
                  {manager.designation || 'Manager'}
                  {manager.department ? ` · ${manager.department}` : ''}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#748196]">
                Reporting Manager
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#B45309]">
                Pending Administrator assignment
              </p>
            </div>
          )}

          <span
            style={{
              backgroundColor: manager ? '#ECF8F3' : '#FFF7E9',
              color: manager ? '#369C80' : '#B45309',
            }}
            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0"
          >
            {manager ? 'Assigned' : 'Pending'}
          </span>
        </div>
      </motion.section>
    </motion.div>
  );
}
