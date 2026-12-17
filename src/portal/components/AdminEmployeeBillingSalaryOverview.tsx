import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BadgeCheck,
  Calendar,
  Clock,
  CreditCard,
  IndianRupee,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { apiRequest } from '../api/client';

function getTodayKolkataISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function getCurrentMonthKolkata(): string {
  return getTodayKolkataISO().slice(0, 7);
}

interface AdminEmployeeBillingSalaryOverviewProps {
  employeeId: string;
  refreshSignal?: number;
}

type OverviewDateMode = 'month' | 'prev_month' | 'month_wise' | 'custom';

function formatInr(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return '₹0.00';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function StatusBadge({ status }: { status?: string | null }) {
  const s = (status || 'UNKNOWN').toUpperCase();
  const cls =
    s === 'ACTIVE' || s === 'PAID'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : s === 'PARTIAL'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : s === 'INACTIVE' || s === 'UNPAID' || s === 'REJECTED'
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-slate-200 bg-slate-50 text-slate-600';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {s.replace(/_/g, ' ')}
    </span>
  );
}

export function AdminEmployeeBillingSalaryOverview({
  employeeId,
  refreshSignal = 0,
}: AdminEmployeeBillingSalaryOverviewProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const todayISO = getTodayKolkataISO();
  const [mode, setMode] = useState<OverviewDateMode>('month');
  const [monthWise, setMonthWise] = useState(getCurrentMonthKolkata());
  const [fromDate, setFromDate] = useState(`${todayISO.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(todayISO);

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetail = useCallback(async () => {
    if (!employeeId) return;
    if (mode === 'custom' && (!fromDate || !toDate || fromDate > toDate)) {
      setError('Please select a valid From and To date.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (mode === 'custom') {
        qs.set('from', fromDate);
        qs.set('to', toDate);
      } else if (mode === 'month_wise') {
        qs.set('month', monthWise);
      } else {
        qs.set('period', mode);
      }
      const res = await apiRequest<any>(`/api/admin/finance/employee/${employeeId}?${qs.toString()}`);
      setDetail(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Billing & Salary Overview.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, mode, monthWise, fromDate, toDate]);

  useEffect(() => {
    if (mode !== 'custom') {
      loadDetail();
    }
  }, [mode, monthWise, refreshSignal, loadDetail]);

  const s = detail?.summary;
  const emp = detail?.employee;
  const isProfit = (s?.grossProfitOrLoss ?? 0) >= 0;

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Header & Date Filters */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-[#0F172A]">Billing &amp; Salary Overview</h2>
            <p className="text-[12.5px] text-[#64748B]">
              Consolidated resource billing, salary payable, payment status, and profit margin for{' '}
              <span className="font-semibold text-[#0F172A]">
                {detail?.period ? `${detail.period.from} to ${detail.period.to}` : 'selected period'}
              </span>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={loadDetail}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-semibold text-[#334155] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['month', 'This Month'],
                ['prev_month', 'Last Month'],
                ['month_wise', 'Select Month & Year'],
                ['custom', 'Custom Date Range'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`rounded-xl px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  mode === k
                    ? 'bg-[#1D4ED8] text-white shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'month_wise' && (
              <input
                type="month"
                value={monthWise}
                onChange={(e) => setMonthWise(e.target.value)}
                className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12.5px] text-[#0F172A]"
              />
            )}
            {mode === 'custom' && (
              <>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12.5px]"
                />
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12.5px]"
                />
                <button
                  type="button"
                  onClick={loadDetail}
                  className="rounded-xl bg-[#1D4ED8] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Apply
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !detail ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white p-4"
            >
              <div className="h-3 w-24 rounded bg-[#E2E8F0]" />
              <div className="mt-3 h-6 w-32 rounded bg-[#F1F5F9]" />
            </div>
          ))}
        </div>
      ) : detail && s ? (
        <>
          {/* Primary Financial KPIs */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/70 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#1E40AF]">
                <span>Total Client Bill</span>
                <IndianRupee className="h-4 w-4 text-[#1D4ED8]" />
              </div>
              <p className="mt-1.5 text-[22px] font-bold text-[#0F172A]">{formatInr(s.totalRevenue)}</p>
              <p className="mt-0.5 text-[11px] text-[#475569]">
                {s.totalBillableHours ?? s.totalApprovedHours}h billable @{' '}
                {detail.currentBillingRate !== null ? `${formatInr(detail.currentBillingRate)}/hr` : 'Unset'}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#64748B]">
                <span>Actual Salary Payable</span>
                <CreditCard className="h-4 w-4 text-[#475569]" />
              </div>
              <p className="mt-1.5 text-[22px] font-bold text-[#0F172A]">
                {formatInr(s.totalSalaryExpense)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Paid: {formatInr(s.totalSalaryPaid)} · Pending: {formatInr(s.pendingSalary)}
              </p>
            </div>

            <div
              className={`rounded-2xl border p-4 shadow-2xs ${
                isProfit ? 'border-emerald-200 bg-emerald-50/60' : 'border-red-200 bg-red-50/70'
              }`}
            >
              <div
                className={`flex items-center justify-between text-[11.5px] font-semibold ${
                  isProfit ? 'text-emerald-800' : 'text-red-800'
                }`}
              >
                <span>{isProfit ? 'Gross Profit' : 'Gross Loss'}</span>
                {isProfit ? (
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-600" />
                )}
              </div>
              <p
                className={`mt-1.5 text-[22px] font-bold ${
                  isProfit ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatInr(s.grossProfitOrLoss)}
              </p>
              <p className={`mt-0.5 text-[11px] ${isProfit ? 'text-emerald-700' : 'text-red-700'}`}>
                Margin:{' '}
                {s.profitMarginPercent !== null ? `${s.profitMarginPercent}%` : 'No Revenue'}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#64748B]">
                <span>Working Hours &amp; Days</span>
                <Clock className="h-4 w-4 text-[#1D4ED8]" />
              </div>
              <p className="mt-1.5 text-[22px] font-bold text-[#0F172A]">
                {s.totalApprovedHours}h{' '}
                <span className="text-[14px] font-semibold text-[#64748B]">
                  ({s.totalWorkingDays} {s.totalWorkingDays === 1 ? 'day' : 'days'})
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Distinct eligible approved work-log dates
              </p>
            </div>
          </div>

          {/* Complete 18-Field Structured Financial Profile */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#1D4ED8]" />
                <h3 className="text-[14px] font-bold text-[#0F172A]">
                  Complete Employee Financial &amp; Billing Summary
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                  {detail.salaryType === 'FIXED_ANNUAL' ? 'Fixed Annual Salary' : 'Hourly Salary'}
                </span>
                <StatusBadge status={detail.paymentStatus} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: 'Employee Status', value: <StatusBadge status={emp?.accountStatus} /> },
                { label: 'Unique Employee ID', value: emp?.employeeCode || '—' },
                { label: 'Resource / Employee Name', value: emp?.fullName || '—' },
                {
                  label: 'Date of Joining',
                  value: emp?.dateOfJoining ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
                      {emp.dateOfJoining}
                    </span>
                  ) : (
                    'Not Set'
                  ),
                },
                {
                  label: 'Client Billing Rate Per Hour',
                  value:
                    detail.currentBillingRate !== null
                      ? `${formatInr(detail.currentBillingRate)}/hr`
                      : 'Not Configured',
                },
                {
                  label: 'Employee Salary Rate Per Hour',
                  value:
                    detail.salaryType === 'FIXED_ANNUAL'
                      ? 'N/A (Fixed Annual)'
                      : detail.currentSalaryRate !== null
                        ? `${formatInr(detail.currentSalaryRate)}/hr`
                        : 'Not Configured',
                },
                { label: 'Total Working Hours', value: `${s.totalApprovedHours} hrs` },
                { label: 'Total Working Days', value: `${s.totalWorkingDays} days` },
                {
                  label: 'Total Client Bill',
                  value: <span className="text-[#1D4ED8]">{formatInr(s.totalRevenue)}</span>,
                },
                {
                  label: 'Annual Payable Salary',
                  value:
                    s.annualPayableSalary !== null
                      ? formatInr(s.annualPayableSalary)
                      : 'N/A (Hourly)',
                },
                {
                  label: 'Monthly Payable Salary',
                  value:
                    s.monthlyPayableSalary !== null
                      ? formatInr(s.monthlyPayableSalary)
                      : 'N/A (Hourly)',
                },
                {
                  label: 'Actual Salary Payable',
                  value: (
                    <span>
                      {formatInr(s.totalSalaryExpense)}
                      {s.unpaidLeaveDays > 0 && (
                        <span className="ml-1.5 text-[11px] font-normal text-amber-700">
                          (-{s.unpaidLeaveDays}d unpaid)
                        </span>
                      )}
                      {s.salaryAdjustment !== 0 && (
                        <span className="ml-1.5 text-[11px] font-normal text-[#64748B]">
                          (Adj: {formatInr(s.salaryAdjustment)})
                        </span>
                      )}
                    </span>
                  ),
                },
                {
                  label: 'Total Salary Paid',
                  value: <span className="text-emerald-700">{formatInr(s.totalSalaryPaid)}</span>,
                },
                {
                  label: 'Pending Salary',
                  value: (
                    <span className={s.pendingSalary > 0 ? 'text-amber-700' : 'text-[#0F172A]'}>
                      {formatInr(s.pendingSalary)}
                    </span>
                  ),
                },
                {
                  label: 'Gross Profit / Loss',
                  value: (
                    <span className={isProfit ? 'text-emerald-700' : 'text-red-700'}>
                      {formatInr(s.grossProfitOrLoss)}
                    </span>
                  ),
                },
                {
                  label: 'Profit / Loss Percentage',
                  value: (
                    <span className={isProfit ? 'text-emerald-700' : 'text-red-700'}>
                      {s.profitMarginPercent !== null ? `${s.profitMarginPercent}%` : '—'}
                    </span>
                  ),
                },
                {
                  label: 'Salary Payment Status',
                  value: <StatusBadge status={detail.paymentStatus} />,
                },
                {
                  label: 'Last Payment Date',
                  value: detail.lastPaymentDate ? (
                    <span className="inline-flex items-center gap-1.5">
                      <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                      {detail.lastPaymentDate}
                    </span>
                  ) : (
                    'No Payments Yet'
                  ),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC]/80 px-3.5 py-2.5"
                >
                  <p className="text-[11px] font-medium text-[#64748B]">{item.label}</p>
                  <div className="mt-1 text-[13.5px] font-bold text-[#0F172A]">{item.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Date-Wise Work Log Financial Breakdown */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <h3 className="mb-3 text-[14px] font-bold text-[#0F172A]">
              Approved Work-Log Billing &amp; Salary Breakdown
            </h3>
            {detail.breakdown?.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-[12px]">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                    <tr>
                      <th className="px-3 py-2.5">Work Date</th>
                      <th className="px-3 py-2.5">Hours</th>
                      <th className="px-3 py-2.5">Sal Rate</th>
                      <th className="px-3 py-2.5">Bill Rate</th>
                      <th className="px-3 py-2.5">Client Bill</th>
                      <th className="px-3 py-2.5">Log Salary</th>
                      <th className="px-3 py-2.5">Log P&amp;L</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {detail.breakdown.map((b: any) => (
                      <tr key={b.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-2.5 font-semibold whitespace-nowrap">{b.workDate}</td>
                        <td className="px-3 py-2.5">{b.approvedHours}h</td>
                        <td className="px-3 py-2.5">
                          {b.salaryRate !== null ? formatInr(b.salaryRate) : 'Fixed'}
                        </td>
                        <td className="px-3 py-2.5">
                          {b.billingRate !== null ? formatInr(b.billingRate) : 'Unset'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#1D4ED8]">
                          {formatInr(b.revenue)}
                        </td>
                        <td className="px-3 py-2.5">{formatInr(b.salaryExpense)}</td>
                        <td
                          className={`px-3 py-2.5 font-bold ${
                            b.grossProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {formatInr(b.grossProfitOrLoss)}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={b.paymentStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-4 text-[12.5px] text-[#64748B]">
                No admin-approved work logs recorded for this period.
              </p>
            )}
          </div>
        </>
      ) : null}
    </motion.div>
  );
}
