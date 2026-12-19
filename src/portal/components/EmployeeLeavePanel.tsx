import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

interface EmployeeLeavePanelProps {
  todayISO: string;
  onLeaveChanged?: () => void;
}

type LeaveFilterMode = 'month' | 'month_wise' | 'all' | 'custom';

function getKolkataCurrentMonth(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  return `${y}-${m}`;
}

function getKolkataTodayISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatDateDDMMYYYY(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function countCalendarDaysInclusive(fromISO: string, toISO: string): number {
  if (!fromISO || !toISO || fromISO > toISO) return 0;
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  const startMs = Date.UTC(fy, fm - 1, fd);
  const endMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((endMs - startMs) / 86400000) + 1;
}

function countWorkingDaysPreview(fromISO: string, toISO: string, duration: 'FULL_DAY' | 'HALF_DAY'): number {
  if (!fromISO || !toISO || fromISO > toISO) return 0;
  if (duration === 'HALF_DAY') return fromISO === toISO ? 0.5 : 0;
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  const cur = new Date(Date.UTC(fy, fm - 1, fd));
  const end = new Date(Date.UTC(ty, tm - 1, td));
  let count = 0;
  while (cur <= end) {
    if (cur.getUTCDay() !== 0) count += 1;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

export function EmployeeLeavePanel({ todayISO, onLeaveChanged }: EmployeeLeavePanelProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const currentMonth = useMemo(() => getKolkataCurrentMonth(), []);
  const [liveTodayISO, setLiveTodayISO] = useState<string>(() => getKolkataTodayISO());

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getKolkataTodayISO();
      setLiveTodayISO((prev) => (prev === next ? prev : next));
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const minSelectableDate = liveTodayISO || todayISO;

  const [filterMode, setFilterMode] = useState<LeaveFilterMode>('month');
  const [monthWise, setMonthWise] = useState<string>(currentMonth);
  const [customFrom, setCustomFrom] = useState<string>(`${currentMonth}-01`);
  const [customTo, setCustomTo] = useState<string>(todayISO);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Apply Leave Form (empty by default so employee chooses dates explicitly)
  const [leaveType, setLeaveType] = useState<'PAID' | 'UNPAID'>('PAID');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [fromFocused, setFromFocused] = useState(false);
  const [toFocused, setToFocused] = useState(false);
  const [durationType, setDurationType] = useState<'FULL_DAY' | 'HALF_DAY'>('FULL_DAY');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Interactive calendar month, range selection phase & selected date details
  const [calMonth, setCalMonth] = useState<string>(currentMonth);
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);
  const [selectionPhase, setSelectionPhase] = useState<'idle' | 'start_picked' | 'range_done'>('idle');

  const handleClearSelection = useCallback(() => {
    setFromDate('');
    setToDate('');
    setSelectionPhase('idle');
    setSelectedCalDate(null);
  }, []);

  const shiftCalMonth = useCallback((delta: number) => {
    setCalMonth((prev) => {
      const [y, m] = prev.split('-').map(Number);
      const d = new Date(Date.UTC(y, m - 1 + delta, 1));
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    });
  }, []);

  const loadSummary = useCallback(
    async (silent = false) => {
      const qs = new URLSearchParams();
      if (filterMode === 'month_wise') {
        qs.set('month', monthWise);
      } else if (filterMode === 'custom') {
        if (!customFrom || !customTo || customFrom > customTo) {
          if (!silent) setErr('Please select a valid From and To date range.');
          return;
        }
        qs.set('from', customFrom);
        qs.set('to', customTo);
      } else {
        qs.set('period', filterMode);
      }

      if (!silent) {
        setErr('');
        setLoading(true);
      }
      try {
        const res = await apiRequest<any>(`/api/leaves/employee/summary?${qs.toString()}`, {
          skipCache: !silent,
        });
        setData((prev: any) => (JSON.stringify(prev) === JSON.stringify(res) ? prev : res));
      } catch (e: any) {
        if (!silent) setErr(e?.message || 'Unable to load leave summary.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [filterMode, monthWise, customFrom, customTo]
  );

  useEffect(() => {
    if (filterMode !== 'custom') {
      loadSummary(false);
    }
  }, [filterMode, monthWise, loadSummary]);

  useRealtimeSync(true, (evt) => {
    if (evt.type === 'leave.updated') {
      loadSummary(true);
    }
  });

  const previewDays = useMemo(
    () => countWorkingDaysPreview(fromDate, durationType === 'HALF_DAY' ? fromDate : toDate, durationType),
    [fromDate, toDate, durationType]
  );
  const effectiveEndISO = durationType === 'HALF_DAY' ? fromDate : toDate;
  const totalCalendarDays = useMemo(
    () => countCalendarDaysInclusive(fromDate, effectiveEndISO),
    [fromDate, effectiveEndISO]
  );

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const effectiveTo = durationType === 'HALF_DAY' ? fromDate : toDate;
    if (!fromDate || !effectiveTo) {
      setErr('Please select both From Date and To Date.');
      return;
    }
    if (fromDate < minSelectableDate || effectiveTo < minSelectableDate) {
      setErr('Leave cannot be applied for past dates. Please select today or a future date.');
      return;
    }
    if (effectiveTo < fromDate) {
      setErr('To Date must be on or after From Date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/leaves/employee/apply', {
        method: 'POST',
        body: {
          leaveType,
          fromDate,
          toDate: effectiveTo,
          durationType,
          reason: reason.trim(),
        },
      });
      setMsg(res.message);
      setReason('');
      setFromDate('');
      setToDate('');
      setSelectionPhase('idle');
      await loadSummary();
      onLeaveChanged?.();
    } catch (e: any) {
      setErr(e?.message || 'Unable to submit leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelLeave = async (id: string) => {
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/leaves/employee/${id}/cancel`, {
        method: 'POST',
        body: {},
      });
      setMsg(res.message);
      await loadSummary();
      onLeaveChanged?.();
    } catch (e: any) {
      setErr(e?.message || 'Unable to cancel leave request.');
    }
  };

  // Build interactive calendar days for `calMonth`
  const calendarCells = useMemo(() => {
    const [y, m] = calMonth.split('-').map(Number);
    const firstDay = new Date(Date.UTC(y, m - 1, 1));
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const startWeekday = firstDay.getUTCDay(); // 0=Sun
    const requests: any[] = data?.requests || [];

    const cells: Array<{
      iso: string | null;
      day: number | null;
      status: string | null;
      isSun: boolean;
      leave: any | null;
    }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ iso: null, day: null, status: null, isSun: false, leave: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const matching =
        requests.find(
          (r) => r.status !== 'CANCELLED' && r.fromDate <= iso && r.toDate >= iso
        ) || null;
      cells.push({ iso, day: d, status: matching?.status || null, isSun: wd === 0, leave: matching });
    }
    return cells;
  }, [calMonth, data?.requests]);

  const selectedCalCell = useMemo(
    () => (selectedCalDate ? calendarCells.find((c) => c.iso === selectedCalDate) || null : null),
    [selectedCalDate, calendarCells]
  );

  const bal = data?.balance;
  const emp = data?.employee;
  const requests: any[] = data?.requests || [];

  return (
    <div className="space-y-5">
      {/* Header & Period Filter */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#0F172A]">Leave Management</h2>
          <p className="text-xs text-[#64748B]">
            Period: {bal?.period?.from || '—'} to {bal?.period?.to || '—'} · Direct Admin Approval
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            {(
              [
                ['month', 'This Month'],
                ['month_wise', 'Month Wise'],
                ['all', 'All Time'],
                ['custom', 'Custom Range'],
              ] as const
            ).map(([k, label]) => {
              const active = filterMode === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilterMode(k)}
                  className={`relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="emp-leave-filter-pill"
                      transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 280, damping: 30 }}
                      className="absolute inset-0 -z-10 rounded-lg bg-[#1D4ED8]"
                    />
                  )}
                  {label}
                </button>
              );
            })}
          </div>
          {filterMode === 'month_wise' && (
            <input
              type="month"
              value={monthWise}
              onChange={(e) => setMonthWise(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
            />
          )}
          {filterMode === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
              />
              <span className="text-xs text-[#64748B]">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => loadSummary(false)}
                className="rounded-xl bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Apply
              </button>
            </div>
          )}
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <p className="text-xs text-[#64748B]">Total Allocated Leaves</p>
          <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-[#0F172A]">
            {bal?.totalAllocated ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Paid: {bal?.paid?.totalAllocated ?? 0} · Unpaid: {bal?.unpaid?.allocated ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-4 shadow-xs">
          <p className="text-xs text-[#047857]">Approved Leaves Taken</p>
          <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-[#047857]">
            {bal?.approvedLeavesTaken ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-[#047857]">
            Paid: {bal?.paid?.approvedTaken ?? 0} · Unpaid: {bal?.unpaid?.approvedTaken ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
          <p className="text-xs text-[#1D4ED8]">Available Leaves</p>
          <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-[#1D4ED8]">
            {bal?.availableLeaves ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-[#1D4ED8]">
            Paid Avail: {bal?.paid?.available ?? 0} (Reservable: {bal?.paid?.reservable ?? 0})
          </p>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-4 shadow-xs">
          <p className="text-xs text-[#B45309]">Pending Leave Requests</p>
          <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-[#B45309]">
            {bal?.pendingLeaveRequestsCount ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-[#B45309]">
            {bal?.pendingLeaveDays ?? 0} day(s) awaiting admin approval
          </p>
        </div>
      </div>

      {/* Apply Form + Interactive Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Apply for Leave Form */}
        <form
          onSubmit={handleApplyLeave}
          className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">Apply for Leave</h3>
              <p className="text-[11px] text-[#64748B]">
                {emp?.fullName || 'Employee'} ({emp?.employeeCode || '—'}) · Submitted directly to Admin
              </p>
            </div>
            <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]">
              Paid Avail: {bal?.paid?.reservable ?? 0}d
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as 'PAID' | 'UNPAID')}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <option value="PAID">Paid Leave</option>
                <option value="UNPAID">Unpaid Leave</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Leave Duration</label>
              <select
                value={durationType}
                onChange={(e) => {
                  const v = e.target.value as 'FULL_DAY' | 'HALF_DAY';
                  setDurationType(v);
                  if (v === 'HALF_DAY') setToDate(fromDate);
                }}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <option value="FULL_DAY">Full Day</option>
                <option value="HALF_DAY">Half Day (0.5 day)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">From Date</label>
              <input
                type={fromDate || fromFocused ? 'date' : 'text'}
                required
                placeholder="Select start date"
                min={minSelectableDate}
                value={fromDate}
                onFocus={() => setFromFocused(true)}
                onBlur={() => setFromFocused(false)}
                onChange={(e) => {
                  const nextFrom = e.target.value;
                  setFromDate(nextFrom);
                  if (durationType === 'HALF_DAY') {
                    setToDate(nextFrom);
                    setSelectionPhase(nextFrom ? 'range_done' : 'idle');
                  } else {
                    if (toDate && nextFrom > toDate) {
                      setToDate('');
                      setSelectionPhase(nextFrom ? 'start_picked' : 'idle');
                    } else {
                      setSelectionPhase(nextFrom && toDate ? 'range_done' : nextFrom ? 'start_picked' : 'idle');
                    }
                  }
                }}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 placeholder:text-[#94A3B8]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">To Date</label>
              <input
                type={effectiveEndISO || toFocused ? 'date' : 'text'}
                required
                placeholder="Select end date"
                disabled={durationType === 'HALF_DAY'}
                min={fromDate && fromDate >= minSelectableDate ? fromDate : minSelectableDate}
                value={effectiveEndISO}
                onFocus={() => setToFocused(true)}
                onBlur={() => setToFocused(false)}
                onChange={(e) => {
                  const nextTo = e.target.value;
                  setToDate(nextTo);
                  setSelectionPhase(fromDate && nextTo ? 'range_done' : fromDate ? 'start_picked' : 'idle');
                }}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 placeholder:text-[#94A3B8] disabled:bg-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <span className="text-[#475569]">
              Total Leave Days (Sundays excluded):{' '}
              <strong className="text-[#0F172A]">{previewDays} day(s)</strong>
            </span>
            <span className="text-[#64748B]">
              {leaveType === 'PAID'
                ? `Remaining Paid after request: ${Math.max(0, Number(((bal?.paid?.reservable ?? 0) - previewDays).toFixed(2)))}d`
                : `Unpaid Available: ${bal?.unpaid?.available ?? 0}d`}
            </span>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Reason for Leave *</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain your leave reason clearly..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            />
          </div>

          <button
            type="submit"
            disabled={
              submitting ||
              !fromDate ||
              !effectiveEndISO ||
              previewDays <= 0 ||
              reason.trim().length < 5
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2.5 font-bold text-white disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{submitting ? 'Submitting…' : 'Submit to Admin'}</span>
          </button>
        </form>

        {/* Interactive Leave Calendar */}
        <div className="lg:col-span-5 rounded-2xl border border-[#DBEAFE] bg-white p-5 shadow-[0_4px_20px_-4px_rgba(37,99,235,0.08)] space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <CalendarIcon className="w-4 h-4 text-[#1D4ED8]" />
                <span>Leave Calendar</span>
              </h3>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Select your leave start and end dates.
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftCalMonth(-1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <input
                type="month"
                aria-label="Select month and year"
                value={calMonth}
                onChange={(e) => {
                  if (e.target.value) setCalMonth(e.target.value);
                }}
                className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftCalMonth(1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
              <div key={d} className={`py-1 ${i === 0 ? 'text-[#94A3B8]' : ''}`}>
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso) return <div key={`empty-${idx}`} className="h-9 sm:h-10" />;
              const isToday = cell.iso === minSelectableDate;
              const isPast = cell.iso < minSelectableDate;
              const isStart = Boolean(fromDate && !isPast && cell.iso === fromDate);
              const isEnd = Boolean(effectiveEndISO && !isPast && cell.iso === effectiveEndISO);
              const isEndpoint = isStart || isEnd;
              const isInRange = Boolean(
                !isPast &&
                  fromDate &&
                  effectiveEndISO &&
                  cell.iso > fromDate &&
                  cell.iso < effectiveEndISO
              );
              const isDisabled = isPast && !cell.leave;

              const tone = isEndpoint
                ? 'bg-[#DBEAFE] border-2 border-[#1D4ED8] text-[#1E3A8A] font-bold shadow-2xs'
                : isInRange
                  ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8] font-semibold'
                  : cell.status === 'APPROVED'
                    ? `bg-emerald-50 border-emerald-200 text-emerald-800 font-bold ${isPast ? 'opacity-75' : 'hover:bg-emerald-100/80'}`
                    : cell.status === 'PENDING_ADMIN_APPROVAL' || cell.status === 'PENDING_MANAGER_APPROVAL'
                      ? `bg-amber-50 border-amber-200 text-amber-800 font-bold ${isPast ? 'opacity-75' : 'hover:bg-amber-100/80'}`
                      : cell.status === 'REJECTED'
                        ? `bg-rose-50 border-rose-200 text-rose-700 font-semibold ${isPast ? 'opacity-75' : 'hover:bg-rose-100/80'}`
                        : isPast
                          ? 'bg-slate-50/80 border-slate-100 text-slate-300 cursor-not-allowed'
                          : cell.isSun
                            ? 'bg-slate-100/80 border-slate-200/70 text-slate-400 hover:bg-slate-100'
                            : isToday
                              ? 'bg-white border-[#38BDF8] text-[#0F172A] font-semibold hover:bg-[#F5F3FF] hover:border-[#3B82F6]'
                              : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F5F3FF] hover:border-[#3B82F6]';

              const todayRing = isToday && !isEndpoint ? 'ring-1 ring-[#38BDF8]/60' : '';
              const hoverAnim = !shouldReduceMotion && !isPast ? 'hover:-translate-y-0.5' : '';

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (!cell.iso) return;
                    setSelectedCalDate(cell.iso);
                    if (cell.iso < minSelectableDate) return;

                    if (durationType === 'HALF_DAY') {
                      setFromDate(cell.iso);
                      setToDate(cell.iso);
                      setSelectionPhase('range_done');
                      return;
                    }

                    if (selectionPhase !== 'start_picked') {
                      setFromDate(cell.iso);
                      setToDate('');
                      setSelectionPhase('start_picked');
                    } else if (cell.iso < fromDate) {
                      setFromDate(cell.iso);
                      setToDate('');
                      setSelectionPhase('start_picked');
                    } else {
                      setToDate(cell.iso);
                      setSelectionPhase('range_done');
                    }
                  }}
                  className={`relative flex h-9 sm:h-10 items-center justify-center rounded-lg border text-xs tabular-nums transition-all duration-150 ${tone} ${todayRing} ${hoverAnim}`}
                  title={
                    cell.status
                      ? `${formatDateDDMMYYYY(cell.iso)}: ${cell.status.replace(/_/g, ' ')}`
                      : isPast
                        ? `${formatDateDDMMYYYY(cell.iso)}: Past date (unavailable)`
                        : cell.isSun
                          ? `${formatDateDDMMYYYY(cell.iso)}: Weekly Holiday`
                          : formatDateDDMMYYYY(cell.iso)
                  }
                >
                  <span>{cell.day}</span>
                  {isToday && (
                    <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#0284C7]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#F1F5F9] pt-2.5 text-[10.5px] text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-[#1D4ED8] bg-[#DBEAFE]" /> Selected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Approved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Rejected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Holiday
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-[#38BDF8] bg-white" /> Today
            </span>
          </div>

          {/* Selected Leave Summary */}
          <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/45 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0F172A]">Selected Leave Summary</span>
              <button
                type="button"
                onClick={handleClearSelection}
                className="text-[11px] font-semibold text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2"
              >
                Clear Selection
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
              <div>
                <span className="text-[#64748B]">Start Date:</span>{' '}
                <strong className="text-[#0F172A] tabular-nums">{formatDateDDMMYYYY(fromDate)}</strong>
              </div>
              <div>
                <span className="text-[#64748B]">End Date:</span>{' '}
                <strong className="text-[#0F172A] tabular-nums">{formatDateDDMMYYYY(effectiveEndISO)}</strong>
              </div>
              <div>
                <span className="text-[#64748B]">Calendar Days:</span>{' '}
                <strong className="text-[#0F172A] tabular-nums">{totalCalendarDays}</strong>
              </div>
              <div>
                <span className="text-[#64748B]">Applicable Leave:</span>{' '}
                <strong className="text-[#1D4ED8] tabular-nums">{previewDays} day(s)</strong>
              </div>
            </div>
          </div>

          {selectedCalCell && selectedCalCell.leave && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#0F172A] tabular-nums">
                  {formatDateDDMMYYYY(selectedCalCell.iso)}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      selectedCalCell.status === 'APPROVED'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : selectedCalCell.status === 'REJECTED'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-amber-200 bg-amber-50 text-amber-700'
                    }`}
                  >
                    {selectedCalCell.status === 'APPROVED'
                      ? 'Approved'
                      : selectedCalCell.status === 'REJECTED'
                        ? 'Rejected'
                        : 'Pending Admin Approval'}
                  </span>
                  <button
                    type="button"
                    aria-label="Close date details"
                    onClick={() => setSelectedCalDate(null)}
                    className="rounded p-0.5 text-[#94A3B8] hover:text-[#475569]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-[11px] text-[#475569] space-y-0.5">
                <p>
                  <span className="font-semibold text-[#0F172A]">
                    {selectedCalCell.leave.leaveType}
                  </span>{' '}
                  · {selectedCalCell.leave.durationType === 'HALF_DAY' ? 'Half Day' : 'Full Day'} ({selectedCalCell.leave.totalDays}d)
                </p>
                <p className="text-[#64748B]">Reason: {selectedCalCell.leave.reason}</p>
                {selectedCalCell.leave.rejectionReason && (
                  <p className="text-red-600">
                    Rejection: {selectedCalCell.leave.rejectionReason}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Leave Requests History */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-3">
        <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-[#1D4ED8]" />
          <span>My Leave Requests</span>
        </h3>
        {loading ? (
          <div className="py-6 flex justify-center text-xs text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
          </div>
        ) : requests.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Dates</th>
                  <th className="py-2.5 px-3 font-semibold">Type &amp; Duration</th>
                  <th className="py-2.5 px-3 font-semibold">Days</th>
                  <th className="py-2.5 px-3 font-semibold">Reason</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-semibold whitespace-nowrap text-[#0F172A]">
                      {r.fromDate === r.toDate ? r.fromDate : `${r.fromDate} → ${r.toDate}`}
                    </td>
                    <td className="py-2.5 px-3">
                      {r.leaveType} · {r.durationType === 'HALF_DAY' ? 'Half Day' : 'Full Day'}
                    </td>
                    <td className="py-2.5 px-3 font-bold tabular-nums">{r.totalDays}d</td>
                    <td className="py-2.5 px-3 max-w-xs">
                      <p className="truncate text-[#475569]">{r.reason}</p>
                      {r.rejectionReason && (
                        <p className="text-[11px] text-red-600 mt-0.5">
                          Rejection: {r.rejectionReason}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          r.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : r.status === 'REJECTED'
                              ? 'bg-red-50 text-red-700'
                              : r.status === 'CANCELLED'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {(r.status === 'PENDING_ADMIN_APPROVAL' ||
                        r.status === 'PENDING_MANAGER_APPROVAL') && (
                        <button
                          type="button"
                          onClick={() => handleCancelLeave(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
            No leave requests found for this period.
          </p>
        )}
      </div>
    </div>
  );
}
