import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';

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

  const [filterMode, setFilterMode] = useState<LeaveFilterMode>('month');
  const [monthWise, setMonthWise] = useState<string>(currentMonth);
  const [customFrom, setCustomFrom] = useState<string>(`${currentMonth}-01`);
  const [customTo, setCustomTo] = useState<string>(todayISO);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Apply Leave Form
  const [leaveType, setLeaveType] = useState<'PAID' | 'UNPAID'>('PAID');
  const [fromDate, setFromDate] = useState(todayISO);
  const [toDate, setToDate] = useState(todayISO);
  const [durationType, setDurationType] = useState<'FULL_DAY' | 'HALF_DAY'>('FULL_DAY');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Interactive calendar month
  const [calMonth, setCalMonth] = useState<string>(currentMonth);

  const loadSummary = useCallback(async () => {
    const qs = new URLSearchParams();
    if (filterMode === 'month_wise') {
      qs.set('month', monthWise);
    } else if (filterMode === 'custom') {
      if (!customFrom || !customTo || customFrom > customTo) {
        setErr('Please select a valid From and To date range.');
        return;
      }
      qs.set('from', customFrom);
      qs.set('to', customTo);
    } else {
      qs.set('period', filterMode);
    }

    setErr('');
    setLoading(true);
    try {
      const res = await apiRequest<any>(`/api/leaves/employee/summary?${qs.toString()}`);
      setData(res);
    } catch (e: any) {
      setErr(e?.message || 'Unable to load leave summary.');
    } finally {
      setLoading(false);
    }
  }, [filterMode, monthWise, customFrom, customTo]);

  useEffect(() => {
    if (filterMode !== 'custom') {
      loadSummary();
    }
  }, [filterMode, monthWise, loadSummary]);

  const previewDays = useMemo(
    () => countWorkingDaysPreview(fromDate, durationType === 'HALF_DAY' ? fromDate : toDate, durationType),
    [fromDate, toDate, durationType]
  );

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setSubmitting(true);
    try {
      const effectiveTo = durationType === 'HALF_DAY' ? fromDate : toDate;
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

    const cells: Array<{ iso: string | null; day: number | null; status: string | null; isSun: boolean }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ iso: null, day: null, status: null, isSun: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const matching = requests.find(
        (r) => r.status !== 'CANCELLED' && r.fromDate <= iso && r.toDate >= iso
      );
      cells.push({ iso, day: d, status: matching?.status || null, isSun: wd === 0 });
    }
    return cells;
  }, [calMonth, data?.requests]);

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
            Period: {bal?.period?.from || '—'} to {bal?.period?.to || '—'} · Reporting Manager:{' '}
            <strong className="text-[#0F172A]">
              {emp?.reportingManager?.fullName || 'Not Assigned'}
            </strong>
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
                onClick={loadSummary}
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
            {bal?.pendingLeaveDays ?? 0} day(s) awaiting manager approval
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
                {emp?.fullName || 'Employee'} ({emp?.employeeCode || '—'}) · Manager:{' '}
                {emp?.reportingManager?.fullName || 'Unassigned'}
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
                type="date"
                required
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  if (durationType === 'HALF_DAY' || e.target.value > toDate) {
                    setToDate(e.target.value);
                  }
                }}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">To Date</label>
              <input
                type="date"
                required
                disabled={durationType === 'HALF_DAY'}
                min={fromDate}
                value={durationType === 'HALF_DAY' ? fromDate : toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 disabled:bg-[#F8FAFC]"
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
            disabled={submitting || previewDays <= 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2.5 font-bold text-white disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{submitting ? 'Submitting…' : 'Submit to Manager'}</span>
          </button>
        </form>

        {/* Interactive Leave Calendar */}
        <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
              <CalendarIcon className="w-4 h-4 text-[#1D4ED8]" />
              <span>Leave Calendar</span>
            </h3>
            <input
              type="month"
              value={calMonth}
              onChange={(e) => setCalMonth(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs"
            />
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[#64748B]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso) return <div key={`empty-${idx}`} className="h-9" />;
              const tone =
                cell.status === 'APPROVED'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-bold'
                  : cell.status === 'PENDING_MANAGER_APPROVAL'
                    ? 'bg-amber-50 border-amber-200 text-amber-800 font-bold'
                    : cell.status === 'REJECTED'
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : cell.isSun
                        ? 'bg-[#F8FAFC] border-transparent text-[#94A3B8]'
                        : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:border-[#1D4ED8]';
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.isSun}
                  onClick={() => {
                    if (!cell.iso) return;
                    setFromDate(cell.iso);
                    setToDate(cell.iso);
                  }}
                  className={`h-9 rounded-lg border text-xs transition-colors ${tone}`}
                  title={cell.status ? `${cell.iso}: ${cell.status.replace(/_/g, ' ')}` : cell.iso}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] text-[#64748B]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Approved
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Pending
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" /> Rejected
            </span>
          </div>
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
                      {r.status === 'PENDING_MANAGER_APPROVAL' && (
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
