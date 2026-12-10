import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  BarChart3,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../api/client';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/exportReports';

interface AdminReportsAnalyticsProps {
  employees: any[];
  managers: any[];
  todayISO: string;
}

type ReportPeriodPreset = 'month' | 'prev_month' | 'all' | 'month_wise' | 'custom';

function formatInr(val: number | string | null | undefined): string {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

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

export function AdminReportsAnalytics({
  employees,
  managers,
  todayISO,
}: AdminReportsAnalyticsProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const currentMonth = useMemo(() => getKolkataCurrentMonth(), []);

  const [periodPreset, setPeriodPreset] = useState<ReportPeriodPreset>('month');
  const [monthWise, setMonthWise] = useState<string>(currentMonth);
  const [customFrom, setCustomFrom] = useState<string>(`${currentMonth}-01`);
  const [customTo, setCustomTo] = useState<string>(todayISO);
  const [employeeFilter, setEmployeeFilter] = useState<string>('');
  const [managerFilter, setManagerFilter] = useState<string>('');

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const buildQueryString = useCallback((): string | null => {
    const qs = new URLSearchParams();
    if (periodPreset === 'custom') {
      if (!customFrom || !customTo) return null;
      if (customFrom > customTo) {
        setError('From Date cannot be after To Date.');
        return null;
      }
      qs.set('period', 'custom');
      qs.set('from', customFrom);
      qs.set('to', customTo);
    } else if (periodPreset === 'month_wise') {
      if (!monthWise) return null;
      qs.set('month', monthWise);
    } else {
      qs.set('period', periodPreset);
    }
    if (employeeFilter) qs.set('employeeId', employeeFilter);
    if (managerFilter) qs.set('managerId', managerFilter);
    return qs.toString();
  }, [periodPreset, customFrom, customTo, monthWise, employeeFilter, managerFilter]);

  const loadReports = useCallback(async () => {
    const query = buildQueryString();
    if (query === null) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<any>(`/api/admin/reports?${query}`);
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load reports and analytics.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    if (periodPreset !== 'custom') {
      loadReports();
    }
  }, [periodPreset, monthWise, employeeFilter, managerFilter, loadReports]);

  const handleDownloadPdf = () => {
    const query = buildQueryString();
    if (!query) return;
    window.open(`/api/admin/reports/pdf?${query}`, '_blank', 'noopener,noreferrer');
  };

  const empAnalytics = data?.employeeAnalytics || {};
  const hrsAnalytics = data?.hoursAnalytics || {};
  const salAnalytics = data?.salaryAnalytics || {};
  const charts = data?.charts || {};

  const monthlyTrend: any[] = charts.monthlyTrend || [];
  const hoursBreakdown: any[] = charts.hoursBreakdown || [];
  const salaryComparison: any[] = charts.salaryComparison || [];
  const employeeWise: any[] = charts.employeeWise || [];
  const managerActivity: any[] = charts.managerActivity || [];

  const hasAnyHours = hoursBreakdown.some((h) => Number(h.hours) > 0);
  const hasAnySalary = salaryComparison.some((s) => Number(s.amount) > 0);

  return (
    <div className="space-y-5">
      {/* 1. Header & Filters */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Enterprise Reports &amp; Analytics
            </h2>
            <p className="text-xs text-[#64748B]">
              Database-synchronized metrics ({data?.period?.from || '—'} to {data?.period?.to || '—'} · Asia/Kolkata)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!data}
              onClick={() =>
                exportRowsToCsv(
                  `lcaptech-work-report-${data?.period?.from || 'report'}.csv`,
                  data?.workReport || []
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Work Hours CSV</span>
            </button>
            <button
              type="button"
              disabled={!data}
              onClick={() =>
                exportRowsToExcel(
                  `lcaptech-salary-report-${data?.period?.from || 'report'}.xlsx`,
                  'Salary Analytics',
                  data?.payrollReport || []
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Salary Excel</span>
            </button>
            <button
              type="button"
              disabled={!data}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-end justify-between gap-3 pt-1 border-t border-[#F1F5F9]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {(
                [
                  ['month', 'This Month'],
                  ['prev_month', 'Last Month'],
                  ['all', 'All Time'],
                  ['month_wise', 'Month Wise'],
                  ['custom', 'Custom Range'],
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
                        layoutId="admin-reports-pill"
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
                max={currentMonth}
                value={monthWise}
                onChange={(e) => setMonthWise(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
              />
            )}

            {periodPreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  max={todayISO}
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                />
                <span className="text-xs text-[#64748B]">to</span>
                <input
                  type="date"
                  max={todayISO}
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={loadReports}
                  className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Apply
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
            >
              <option value="">All Employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </select>
            <select
              value={managerFilter}
              onChange={(e) => setManagerFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
            >
              <option value="">All Managers</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadReports}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 flex items-center justify-center gap-2 text-xs text-[#64748B]">
          <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
          <span>Computing database-verified analytics…</span>
        </div>
      ) : data ? (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-5"
        >
          {/* 2. Employee Analytics */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1D4ED8]" />
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Employee &amp; Manager Directory Analytics
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                <p className="text-[11px] text-[#64748B]">Total Employees</p>
                <p className="mt-1 font-heading text-xl font-bold text-[#0F172A]">
                  {empAnalytics.totalEmployees ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
                <p className="text-[11px] text-[#047857]">Active Employees</p>
                <p className="mt-1 font-heading text-xl font-bold text-[#047857]">
                  {empAnalytics.activeEmployees ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                <p className="text-[11px] text-[#64748B]">Inactive / Archived</p>
                <p className="mt-1 font-heading text-xl font-bold text-[#475569]">
                  {empAnalytics.inactiveEmployees ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-3">
                <p className="text-[11px] text-[#B45309]">Pending Accounts</p>
                <p className="mt-1 font-heading text-xl font-bold text-[#B45309]">
                  {empAnalytics.pendingEmployees ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3">
                <p className="text-[11px] text-[#1D4ED8] flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>KYC Verified</span>
                </p>
                <p className="mt-1 font-heading text-xl font-bold text-[#1D4ED8]">
                  {empAnalytics.kycVerifiedEmployees ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                <p className="text-[11px] text-[#64748B]">Reporting Managers</p>
                <p className="mt-1 font-heading text-xl font-bold text-[#0F172A]">
                  {empAnalytics.totalManagers ?? 0}
                </p>
              </div>
            </div>
          </div>

          {/* 3. Working Hours & Salary Analytics */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Working Hours Analytics */}
            <div className="xl:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Working Hours Analytics</span>
                </h3>
                <span className="text-[11px] font-semibold text-[#64748B]">
                  {hrsAnalytics.totalWorkingDays ?? 0} Working Days
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] text-[#64748B]">Total Submitted</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#0F172A]">
                    {hrsAnalytics.totalSubmittedHours || '0.00'}h
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFE] p-3">
                  <p className="text-[11px] text-[#64748B]">Manager Approved</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#1D4ED8]">
                    {hrsAnalytics.managerApprovedHours || '0.00'}h
                  </p>
                </div>
                <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
                  <p className="text-[11px] text-[#047857]">Admin Approved</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#047857]">
                    {hrsAnalytics.adminApprovedHours || '0.00'}h
                  </p>
                </div>
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-3">
                  <p className="text-[11px] text-[#B45309]">Pending Manager</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#B45309]">
                    {hrsAnalytics.pendingManagerApprovalHours || '0.00'}h
                  </p>
                </div>
                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3">
                  <p className="text-[11px] text-[#1D4ED8]">Pending Admin</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#1D4ED8]">
                    {hrsAnalytics.pendingAdminApprovalHours || '0.00'}h
                  </p>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50/50 p-3">
                  <p className="text-[11px] text-red-700">Rejected Hours</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-red-700">
                    {hrsAnalytics.rejectedHours || '0.00'}h
                  </p>
                </div>
              </div>
            </div>

            {/* Salary & Payment Analytics */}
            <div className="xl:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                  <IndianRupee className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Salary &amp; Payment Analytics</span>
                </h3>
                <span className="text-[11px] text-[#64748B]">
                  {salAnalytics.completedPaymentsCount ?? 0} Paid ·{' '}
                  {salAnalytics.pendingPaymentsCount ?? 0} Pending
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-2.5">
                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/70 px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#1D4ED8]">Total Salary Earned</span>
                  <span className="font-heading text-lg font-bold tabular-nums text-[#0F172A]">
                    {formatInr(salAnalytics.totalSalaryEarned)}
                  </span>
                </div>
                <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/70 px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#047857]">Total Salary Paid</span>
                  <span className="font-heading text-lg font-bold tabular-nums text-[#047857]">
                    {formatInr(salAnalytics.totalSalaryPaid)}
                  </span>
                </div>
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/80 px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#B45309]">Pending Salary Balance</span>
                  <span className="font-heading text-lg font-bold tabular-nums text-[#B45309]">
                    {formatInr(salAnalytics.totalPendingSalary)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Database-Driven Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Monthly Working Hours */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] mb-3 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#1D4ED8]" />
                <span>Monthly Working Hours</span>
              </h3>
              <div className="h-64">
                {monthlyTrend.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="approvedHours" name="Approved Hrs" fill="#10B981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="pendingHours" name="Pending Hrs" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                    No work log records found for the selected filter period.
                  </div>
                )}
              </div>
            </div>

            {/* Monthly Salary Expenses */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] mb-3 flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-[#1D4ED8]" />
                <span>Monthly Salary Expenses (₹)</span>
              </h3>
              <div className="h-64">
                {monthlyTrend.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip formatter={(v: any) => formatInr(v)} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="salaryPaid" name="Paid (₹)" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="salaryPending" name="Pending (₹)" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                    No salary expense records found for the selected filter period.
                  </div>
                )}
              </div>
            </div>

            {/* Approved vs Pending Hours + Paid vs Pending Salary */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] mb-3">
                Approved vs Pending Working Hours
              </h3>
              <div className="h-56">
                {hasAnyHours ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={hoursBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip />
                      <Bar dataKey="hours" name="Hours" radius={[6, 6, 0, 0]}>
                        {hoursBreakdown.map((entry, idx) => (
                          <Cell
                            key={entry.label}
                            fill={['#10B981', '#F59E0B', '#3B82F6', '#EF4444'][idx % 4]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                    No submitted working hours in this period.
                  </div>
                )}
              </div>
            </div>

            {/* Paid vs Pending Salary + Manager Activity */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] mb-3">
                Paid vs Pending Salary &amp; Manager Approvals
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 h-56">
                {hasAnySalary ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={salaryComparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                      <Tooltip formatter={(v: any) => formatInr(v)} />
                      <Bar dataKey="amount" name="Amount (₹)" radius={[6, 6, 0, 0]}>
                        <Cell fill="#10B981" />
                        <Cell fill="#F59E0B" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-[11px] text-[#64748B] px-3 text-center">
                    No earned salary in this period.
                  </div>
                )}

                {managerActivity.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={managerActivity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                      <XAxis dataKey="managerName" tick={{ fontSize: 10, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                      <Tooltip />
                      <Bar dataKey="approvedLogs" name="Approved" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="pendingLogs" name="Pending" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-[11px] text-[#64748B] px-3 text-center">
                    No manager activity in this period.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 5. Employee-Wise & Manager-Wise Breakdown Tables */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#0F172A]">
              Employee-Wise Working Hours &amp; Salary Summary
            </h3>
            {employeeWise.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Employee</th>
                      <th className="py-2.5 px-3 font-semibold">Manager</th>
                      <th className="py-2.5 px-3 font-semibold">Days</th>
                      <th className="py-2.5 px-3 font-semibold">Submitted</th>
                      <th className="py-2.5 px-3 font-semibold">Admin Appr</th>
                      <th className="py-2.5 px-3 font-semibold">Pending</th>
                      <th className="py-2.5 px-3 font-semibold">Rate</th>
                      <th className="py-2.5 px-3 font-semibold">Earned</th>
                      <th className="py-2.5 px-3 font-semibold">Paid</th>
                      <th className="py-2.5 px-3 font-semibold">Pending Bal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {employeeWise.map((row) => (
                      <tr key={row.employeeId} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-[#0F172A]">{row.fullName}</p>
                          <p className="text-[11px] text-[#64748B]">{row.employeeCode}</p>
                        </td>
                        <td className="py-2.5 px-3 text-[#475569]">{row.managerName}</td>
                        <td className="py-2.5 px-3 tabular-nums">{row.workingDays}</td>
                        <td className="py-2.5 px-3 tabular-nums">{row.submittedHours.toFixed(2)}h</td>
                        <td className="py-2.5 px-3 tabular-nums font-semibold text-emerald-700">
                          {row.adminApprovedHours.toFixed(2)}h
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-amber-700">
                          {row.pendingHours.toFixed(2)}h
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          {row.hourlyRate ? `${formatInr(row.hourlyRate)}/hr` : '—'}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums font-semibold text-[#1D4ED8]">
                          {formatInr(row.salaryEarned)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-emerald-700">
                          {formatInr(row.salaryPaid)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums font-bold text-[#0F172A]">
                          {formatInr(row.pendingSalary)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
                No employee work or salary records exist for the selected filters.
              </p>
            )}
          </div>
        </motion.div>
      ) : null}
    </div>
  );
}
