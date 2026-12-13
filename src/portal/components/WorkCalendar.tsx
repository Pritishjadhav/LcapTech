import { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

export interface CalendarWorkLog {
  id: string;
  workDate: string;
  hoursWorked: string;
  projectName?: string | null;
  workDescription: string;
  remarks?: string | null;
  approvalStatus: string;
  paymentStatus?: string;
  submittedAt?: string | null;
  createdAt?: string;
  managerDecisionAt?: string | null;
  managerRemarks?: string | null;
  adminDecisionAt?: string | null;
  adminRemarks?: string | null;
  rejectionReason?: string | null;
  reportingManager?: { fullName: string } | null;
}

export interface CalendarApprovedLeave {
  id: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  durationType: string;
  totalDays: number;
  reason?: string;
}

interface WorkCalendarProps {
  monthKey: string; // YYYY-MM
  selectedDate: string | null;
  todayISO: string;
  minDate?: string | null;
  workLogs: CalendarWorkLog[];
  approvedLeaves: CalendarApprovedLeave[];
  disableIneligibleDates?: boolean;
  onMonthChange: (nextMonthKey: string) => void;
  onSelectDate: (dateISO: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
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

function formatHoursCompact(hours: number): string {
  const rounded = Number(hours.toFixed(2));
  return `${Number.isInteger(rounded) ? rounded : rounded}h`;
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function getStatusPriority(status: string): number {
  switch (status) {
    case 'ADMIN_APPROVED':
      return 6;
    case 'MANAGER_APPROVED':
      return 5;
    case 'PENDING_MANAGER_APPROVAL':
    case 'RETURNED_FOR_CORRECTION':
      return 4;
    case 'DRAFT':
      return 3;
    case 'MANAGER_REJECTED':
    case 'ADMIN_REJECTED':
      return 2;
    default:
      return 1;
  }
}

function getStatusVisual(status: string | null, hasLeave: boolean): {
  cellClass: string;
  dotClass: string;
  label: string;
} {
  if (status === 'ADMIN_APPROVED') {
    return {
      cellClass: 'bg-emerald-50/90 border-emerald-200 hover:bg-emerald-100/70 text-emerald-900',
      dotClass: 'bg-emerald-500',
      label: 'Admin Approved',
    };
  }
  if (status === 'MANAGER_APPROVED') {
    return {
      cellClass: 'bg-[#EFF6FF] border-[#BFDBFE] hover:bg-[#DBEAFE]/70 text-[#1E3A8A]',
      dotClass: 'bg-[#2563EB]',
      label: 'Manager Approved',
    };
  }
  if (status === 'PENDING_MANAGER_APPROVAL' || status === 'RETURNED_FOR_CORRECTION') {
    return {
      cellClass: 'bg-amber-50/90 border-amber-200 hover:bg-amber-100/70 text-amber-900',
      dotClass: 'bg-amber-500',
      label: 'Pending Approval',
    };
  }
  if (status === 'MANAGER_REJECTED' || status === 'ADMIN_REJECTED') {
    return {
      cellClass: 'bg-red-50/90 border-red-200 hover:bg-red-100/70 text-red-800',
      dotClass: 'bg-red-500',
      label: 'Rejected',
    };
  }
  if (status === 'DRAFT') {
    return {
      cellClass: 'bg-purple-50/90 border-purple-200 hover:bg-purple-100/70 text-purple-900',
      dotClass: 'bg-purple-500',
      label: 'Draft',
    };
  }
  if (hasLeave) {
    return {
      cellClass: 'bg-teal-50/90 border-teal-200 hover:bg-teal-100/70 text-teal-900',
      dotClass: 'bg-teal-500',
      label: 'Approved Leave',
    };
  }
  return {
    cellClass: 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A]',
    dotClass: 'bg-transparent',
    label: 'No Work Recorded',
  };
}

export function WorkCalendar({
  monthKey,
  selectedDate,
  todayISO,
  minDate,
  workLogs,
  approvedLeaves,
  disableIneligibleDates = false,
  onMonthChange,
  onSelectDate,
}: WorkCalendarProps) {
  const shouldReduceMotion = useReducedMotion();

  const [year, month] = useMemo(() => {
    const parts = monthKey.split('-').map(Number);
    return [parts[0] || 2026, parts[1] || 1];
  }, [monthKey]);

  const daysInMonth = useMemo(() => new Date(Date.UTC(year, month, 0)).getUTCDate(), [year, month]);
  const firstWeekday = useMemo(
    () => new Date(Date.UTC(year, month - 1, 1)).getUTCDay(),
    [year, month]
  );

  // Group work logs by date for the selected month
  const logsByDate = useMemo(() => {
    const map = new Map<string, CalendarWorkLog[]>();
    for (const log of workLogs) {
      if (!log.workDate.startsWith(monthKey)) continue;
      const list = map.get(log.workDate) || [];
      list.push(log);
      map.set(log.workDate, list);
    }
    return map;
  }, [workLogs, monthKey]);

  // Map approved leave dates in the selected month
  const leavesByDate = useMemo(() => {
    const map = new Map<string, CalendarApprovedLeave[]>();
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
      const matched = approvedLeaves.filter((lv) => iso >= lv.fromDate && iso <= lv.toDate);
      if (matched.length > 0) map.set(iso, matched);
    }
    return map;
  }, [approvedLeaves, monthKey, daysInMonth]);

  // Monthly summary metrics
  const summary = useMemo(() => {
    const workingDates = new Set<string>();
    let submittedHours = 0;
    let adminApprovedHours = 0;
    let pendingHours = 0;
    let rejectedHours = 0;

    for (const log of workLogs) {
      if (!log.workDate.startsWith(monthKey)) continue;
      const hrs = Number(log.hoursWorked || 0);
      if (log.approvalStatus === 'DRAFT') continue;
      if (log.approvalStatus === 'MANAGER_REJECTED' || log.approvalStatus === 'ADMIN_REJECTED') {
        rejectedHours += hrs;
        continue;
      }
      workingDates.add(log.workDate);
      submittedHours += hrs;
      if (log.approvalStatus === 'ADMIN_APPROVED') {
        adminApprovedHours += hrs;
      } else {
        pendingHours += hrs;
      }
    }

    let approvedLeaveDays = 0;
    leavesByDate.forEach((list) => {
      const hasHalf = list.some((l) => l.durationType === 'HALF_DAY');
      approvedLeaveDays += hasHalf ? 0.5 : 1;
    });

    return {
      workingDays: workingDates.size,
      submittedHours: Number(submittedHours.toFixed(2)),
      adminApprovedHours: Number(adminApprovedHours.toFixed(2)),
      pendingHours: Number(pendingHours.toFixed(2)),
      rejectedHours: Number(rejectedHours.toFixed(2)),
      approvedLeaveDays: Number(approvedLeaveDays.toFixed(2)),
    };
  }, [workLogs, monthKey, leavesByDate]);

  const currentMonthKey = todayISO.slice(0, 7);

  return (
    <div className="space-y-4">
      {/* Monthly Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-[#64748B]">Working Days</p>
          <p className="mt-0.5 text-[17px] font-bold text-[#0F172A]">{summary.workingDays}</p>
        </div>
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/70 px-3.5 py-2.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-[#1E40AF]">Submitted Hours</p>
          <p className="mt-0.5 text-[17px] font-bold text-[#1D4ED8]">{summary.submittedHours}h</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-emerald-800">Admin Approved</p>
          <p className="mt-0.5 text-[17px] font-bold text-emerald-700">
            {summary.adminApprovedHours}h
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-amber-800">Pending Hours</p>
          <p className="mt-0.5 text-[17px] font-bold text-amber-700">{summary.pendingHours}h</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-red-700">Rejected Hours</p>
          <p className="mt-0.5 text-[17px] font-bold text-red-700">{summary.rejectedHours}h</p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-teal-800">Approved Leaves</p>
          <p className="mt-0.5 text-[17px] font-bold text-teal-700">
            {summary.approvedLeaveDays}d
          </p>
        </div>
      </div>

      {/* Calendar Card */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-2xs">
        {/* Controls Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <CalendarIcon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#0F172A]">
                {MONTH_NAMES[month - 1]} {year}
              </h3>
              <p className="text-[11px] text-[#64748B]">Asia/Kolkata · Click any date to inspect</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onMonthChange(shiftMonthKey(monthKey, -1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <input
              type="month"
              value={monthKey}
              onChange={(e) => {
                if (e.target.value) onMonthChange(e.target.value);
              }}
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#0F172A]"
            />

            <button
              type="button"
              onClick={() => onMonthChange(shiftMonthKey(monthKey, 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                onMonthChange(currentMonthKey);
                onSelectDate(todayISO);
              }}
              className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[12px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]/70"
            >
              Today
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-center text-[11px] font-semibold uppercase tracking-wider text-[#64748B]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Animated Calendar Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={monthKey}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-7 gap-1.5"
          >
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <div key={`empty-${idx}`} className="min-h-[66px] sm:min-h-[74px] rounded-xl bg-[#F8FAFC]/50" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateISO = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
              const dayLogs = logsByDate.get(dateISO) || [];
              const dayLeaves = leavesByDate.get(dateISO) || [];

              const totalDayHours = dayLogs.reduce(
                (acc, item) => acc + Number(item.hoursWorked || 0),
                0
              );

              // Pick highest-priority status on that date for color coding
              const primaryStatus =
                dayLogs.length > 0
                  ? [...dayLogs].sort(
                      (a, b) =>
                        getStatusPriority(b.approvalStatus) - getStatusPriority(a.approvalStatus)
                    )[0].approvalStatus
                  : null;

              const visual = getStatusVisual(primaryStatus, dayLeaves.length > 0);
              const isToday = dateISO === todayISO;
              const isSelected = dateISO === selectedDate;
              const isFuture = dateISO > todayISO;
              const isBeforeJoining = Boolean(minDate && dateISO < minDate);
              const isDisabled = disableIneligibleDates && (isFuture || isBeforeJoining);

              return (
                <button
                  key={dateISO}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSelectDate(dateISO)}
                  className={`relative flex min-h-[66px] sm:min-h-[74px] flex-col justify-between rounded-xl border p-1.5 sm:p-2 text-left transition-all ${
                    isDisabled
                      ? 'cursor-not-allowed border-[#F1F5F9] bg-[#F8FAFC] text-[#CBD5E1]'
                      : visual.cellClass
                  } ${isSelected ? 'ring-2 ring-[#1D4ED8] ring-offset-1 shadow-xs' : ''} ${
                    isToday && !isSelected ? 'ring-1 ring-[#38BDF8]' : ''
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={`text-[12px] font-bold ${
                        isToday
                          ? 'inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1D4ED8] text-white text-[11px]'
                          : ''
                      }`}
                    >
                      {dayNum}
                    </span>

                    {(dayLogs.length > 0 || dayLeaves.length > 0) && (
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${visual.dotClass}`}
                        title={visual.label}
                      />
                    )}
                  </div>

                  <div className="mt-1 space-y-0.5">
                    {dayLogs.length > 0 ? (
                      <p className="text-[11px] sm:text-[12px] font-bold leading-tight">
                        {formatHoursCompact(totalDayHours)}
                      </p>
                    ) : dayLeaves.length > 0 ? (
                      <p className="text-[10px] font-semibold leading-tight truncate">Leave</p>
                    ) : null}

                    {dayLogs.length > 1 && (
                      <p className="hidden sm:block text-[9.5px] font-medium opacity-80">
                        {dayLogs.length} entries
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </motion.div>
        </AnimatePresence>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#F1F5F9] pt-3 text-[11px] text-[#475569]">
          {[
            ['bg-emerald-500', 'Admin Approved'],
            ['bg-[#2563EB]', 'Manager Approved'],
            ['bg-amber-500', 'Pending Approval'],
            ['bg-red-500', 'Rejected'],
            ['bg-purple-500', 'Draft'],
            ['bg-teal-500', 'Approved Leave'],
          ].map(([dot, text]) => (
            <span key={text} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
              {text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
