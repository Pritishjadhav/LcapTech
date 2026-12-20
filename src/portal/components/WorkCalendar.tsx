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

interface WorkCalendarSummaryProps {
  monthKey: string;
  workLogs: CalendarWorkLog[];
  approvedLeaves: CalendarApprovedLeave[];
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

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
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
      cellClass:
        'bg-emerald-50/90 border-emerald-200 hover:bg-emerald-100/70 text-emerald-900 dark:bg-[#0D2E25] dark:border-[#10B981]/40 dark:hover:bg-[#123D31] dark:text-[#6EE7B7]',
      dotClass: 'bg-emerald-500 dark:bg-[#34D399]',
      label: 'Admin Approved',
    };
  }
  if (status === 'MANAGER_APPROVED') {
    return {
      cellClass:
        'bg-[#EFF6FF] border-[#BFDBFE] hover:bg-[#DBEAFE]/70 text-[#1E3A8A] dark:bg-[#172B46] dark:border-[#3B82F6]/45 dark:hover:bg-[#1E3A5F] dark:text-[#93C5FD]',
      dotClass: 'bg-[#2563EB] dark:bg-[#60A5FA]',
      label: 'Manager Approved',
    };
  }
  if (status === 'PENDING_MANAGER_APPROVAL' || status === 'RETURNED_FOR_CORRECTION') {
    return {
      cellClass:
        'bg-amber-50/90 border-amber-200 hover:bg-amber-100/70 text-amber-900 dark:bg-[#2F2412] dark:border-[#F59E0B]/40 dark:hover:bg-[#3D2E16] dark:text-[#FCD34D]',
      dotClass: 'bg-amber-500 dark:bg-[#FBBF24]',
      label: 'Pending Approval',
    };
  }
  if (status === 'MANAGER_REJECTED' || status === 'ADMIN_REJECTED') {
    return {
      cellClass:
        'bg-red-50/90 border-red-200 hover:bg-red-100/70 text-red-800 dark:bg-[#32171D] dark:border-[#EF4444]/40 dark:hover:bg-[#421D25] dark:text-[#FCA5A5]',
      dotClass: 'bg-red-500 dark:bg-[#F87171]',
      label: 'Rejected',
    };
  }
  if (status === 'DRAFT') {
    return {
      cellClass:
        'bg-purple-50/90 border-purple-200 hover:bg-purple-100/70 text-purple-900 dark:bg-[#261B3B] dark:border-[#8B5CF6]/40 dark:hover:bg-[#32234D] dark:text-[#DDD6FE]',
      dotClass: 'bg-purple-500 dark:bg-[#A78BFA]',
      label: 'Draft',
    };
  }
  if (hasLeave) {
    return {
      cellClass:
        'bg-teal-50/90 border-teal-200 hover:bg-teal-100/70 text-teal-900 dark:bg-[#112D32] dark:border-[#14B8A6]/40 dark:hover:bg-[#163B42] dark:text-[#5EEAD4]',
      dotClass: 'bg-teal-500 dark:bg-[#2DD4BF]',
      label: 'Approved Leave',
    };
  }
  return {
    cellClass:
      'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A] dark:bg-[#1E293B] dark:border-[#334155] dark:hover:bg-[#293B52] dark:text-[#F1F5F9]',
    dotClass: 'bg-transparent',
    label: 'No Work Recorded',
  };
}

export function WorkCalendarSummary({
  monthKey,
  workLogs,
  approvedLeaves,
}: WorkCalendarSummaryProps) {
  const [year, month] = useMemo(() => {
    const parts = monthKey.split('-').map(Number);
    return [parts[0] || 2026, parts[1] || 1];
  }, [monthKey]);

  const daysInMonth = useMemo(() => new Date(Date.UTC(year, month, 0)).getUTCDate(), [year, month]);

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
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
      const matched = approvedLeaves.filter((lv) => iso >= lv.fromDate && iso <= lv.toDate);
      if (matched.length > 0) {
        const hasHalf = matched.some((l) => l.durationType === 'HALF_DAY');
        approvedLeaveDays += hasHalf ? 0.5 : 1;
      }
    }

    return {
      workingDays: workingDates.size,
      submittedHours: Number(submittedHours.toFixed(2)),
      adminApprovedHours: Number(adminApprovedHours.toFixed(2)),
      pendingHours: Number(pendingHours.toFixed(2)),
      rejectedHours: Number(rejectedHours.toFixed(2)),
      approvedLeaveDays: Number(approvedLeaveDays.toFixed(2)),
    };
  }, [workLogs, monthKey, approvedLeaves, daysInMonth]);

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white dark:border-[#334155] dark:bg-[#1E293B] px-3 py-2 shadow-2xs">
        <p className="text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">Working Days</p>
        <p className="mt-0.5 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">{summary.workingDays}</p>
      </div>
      <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/70 dark:border-[#3B82F6]/35 dark:bg-[#172B46] px-3 py-2 shadow-2xs">
        <p className="text-[10.5px] font-semibold text-[#1E40AF] dark:text-[#93C5FD]">Submitted Hours</p>
        <p className="mt-0.5 text-[16px] font-bold text-[#1D4ED8] dark:text-[#60A5FA]">{summary.submittedHours}h</p>
      </div>
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-[#10B981]/35 dark:bg-[#0D2E25] px-3 py-2 shadow-2xs">
        <p className="text-[10.5px] font-semibold text-emerald-800 dark:text-[#6EE7B7]">Admin Approved</p>
        <p className="mt-0.5 text-[16px] font-bold text-emerald-700 dark:text-[#34D399]">
          {summary.adminApprovedHours}h
        </p>
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:border-[#F59E0B]/35 dark:bg-[#2F2412] px-3 py-2 shadow-2xs">
        <p className="text-[10.5px] font-semibold text-amber-800 dark:text-[#FCD34D]">Pending Hours</p>
        <p className="mt-0.5 text-[16px] font-bold text-amber-700 dark:text-[#FBBF24]">{summary.pendingHours}h</p>
      </div>
      <div className="rounded-xl border border-red-200 bg-red-50/70 dark:border-[#EF4444]/35 dark:bg-[#32171D] px-3 py-2 shadow-2xs">
        <p className="text-[10.5px] font-semibold text-red-700 dark:text-[#FCA5A5]">Rejected Hours</p>
        <p className="mt-0.5 text-[16px] font-bold text-red-700 dark:text-[#F87171]">{summary.rejectedHours}h</p>
      </div>
      <div className="rounded-xl border border-teal-200 bg-teal-50/70 dark:border-[#14B8A6]/35 dark:bg-[#112D32] px-3 py-2 shadow-2xs">
        <p className="text-[10.5px] font-semibold text-teal-800 dark:text-[#5EEAD4]">Approved Leaves</p>
        <p className="mt-0.5 text-[16px] font-bold text-teal-700 dark:text-[#2DD4BF]">{summary.approvedLeaveDays}d</p>
      </div>
    </div>
  );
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

  const leavesByDate = useMemo(() => {
    const map = new Map<string, CalendarApprovedLeave[]>();
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
      const matched = approvedLeaves.filter((lv) => iso >= lv.fromDate && iso <= lv.toDate);
      if (matched.length > 0) map.set(iso, matched);
    }
    return map;
  }, [approvedLeaves, monthKey, daysInMonth]);

  const currentMonthKey = todayISO.slice(0, 7);

  return (
    <div className="w-full lg:max-w-[408px] rounded-2xl border border-[#E2E8F0] bg-white dark:border-[#334155] dark:bg-[#162132] p-2.5 sm:p-3.5 shadow-2xs">
      {/* Compact Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#1E3A5F] dark:text-[#60A5FA]">
            <CalendarIcon className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {MONTH_NAMES[month - 1]} {year}
            </h3>
            <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Asia/Kolkata</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonthKey(monthKey, -1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#293B52]"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <input
            type="month"
            value={monthKey}
            onChange={(e) => {
              if (e.target.value) onMonthChange(e.target.value);
            }}
            aria-label="Select month and year"
            className="min-w-[138px] sm:min-w-[146px] rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
          />

          <button
            type="button"
            onClick={() => onMonthChange(shiftMonthKey(monthKey, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#293B52]"
            aria-label="Next month"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onMonthChange(currentMonthKey);
              onSelectDate(todayISO);
            }}
            className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]/70 dark:border-[#3B82F6]/45 dark:bg-[#1E3A5F] dark:text-[#93C5FD] dark:hover:bg-[#264A78]"
          >
            Today
          </button>
        </div>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-0.5 text-center text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#CBD5E1]"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Animated Compact Calendar Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={monthKey}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-7 gap-1"
        >
          {Array.from({ length: firstWeekday }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-[46px] rounded-lg bg-[#F8FAFC]/50 dark:bg-[#111827]/60" />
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

            const hasStatusTint = Boolean(primaryStatus || dayLeaves.length > 0);
            return (
              <button
                key={dateISO}
                type="button"
                disabled={isDisabled}
                onClick={() => onSelectDate(dateISO)}
                className={`relative flex h-[46px] flex-col justify-between rounded-lg border px-1.5 py-1 text-left transition-all ${
                  isDisabled
                    ? 'cursor-not-allowed border-[#F1F5F9] bg-[#F8FAFC] text-[#CBD5E1] dark:border-[#243247] dark:bg-[#111827]/70 dark:text-[#64748B]'
                    : visual.cellClass
                } ${
                  isSelected
                    ? `ring-2 ring-[#1D4ED8] dark:ring-[#60A5FA] ring-offset-1 dark:ring-offset-[#162132] shadow-2xs ${
                        !hasStatusTint ? 'dark:!bg-[#1E3A5F]' : ''
                      }`
                    : ''
                } ${isToday && !isSelected ? 'ring-1 ring-[#38BDF8] dark:ring-[#60A5FA]' : ''}`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`text-[11px] font-bold leading-none ${
                      isToday
                        ? 'inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1D4ED8] text-white text-[9.5px]'
                        : ''
                    }`}
                  >
                    {dayNum}
                  </span>

                  {(dayLogs.length > 0 || dayLeaves.length > 0) && (
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${visual.dotClass}`}
                      title={visual.label}
                    />
                  )}
                </div>

                {dayLogs.length > 0 ? (
                  <p className="text-[10px] font-bold leading-none truncate">
                    {formatHoursCompact(totalDayHours)}
                  </p>
                ) : dayLeaves.length > 0 ? (
                  <p className="text-[9px] font-semibold leading-none truncate">Leave</p>
                ) : (
                  <span className="h-2.5" />
                )}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>

      {/* Compact Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#F1F5F9] dark:border-[#334155] pt-2.5 text-[10px] text-[#475569] dark:text-[#CBD5E1]">
        {[
          ['bg-emerald-500 dark:bg-[#34D399]', 'Admin Approved'],
          ['bg-[#2563EB] dark:bg-[#60A5FA]', 'Manager Approved'],
          ['bg-amber-500 dark:bg-[#FBBF24]', 'Pending'],
          ['bg-red-500 dark:bg-[#F87171]', 'Rejected'],
          ['bg-purple-500 dark:bg-[#A78BFA]', 'Draft'],
          ['bg-teal-500 dark:bg-[#2DD4BF]', 'Leave'],
        ].map(([dot, text]) => (
          <span key={text} className="inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${dot}`} />
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}
