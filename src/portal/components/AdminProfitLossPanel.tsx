import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/exportReports';

interface AdminProfitLossPanelProps {
  employees: any[];
  managers: any[];
  todayISO: string;
  onViewEmployeeFinance: (employeeId: string) => void;
}

type FinPeriodPreset =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'prev_month'
  | 'last_3_months'
  | 'fy'
  | 'all'
  | 'month_wise'
  | 'custom';

function formatInr(val: number | string | null | undefined): string {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminProfitLossPanel({
  employees,
  managers,
  todayISO,
  onViewEmployeeFinance,
}: AdminProfitLossPanelProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [subTab, setSubTab] = useState<'pnl' | 'collections'>('pnl');

  // P&L Filters (Default: This Month)
  const [period, setPeriod] = useState<FinPeriodPreset>('month');
  const [monthWise, setMonthWise] = useState(todayISO.slice(0, 7));
  const [customFrom, setCustomFrom] = useState(`${todayISO.slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(todayISO);
  const [empFilter, setEmpFilter] = useState('');
  const [mgrFilter, setMgrFilter] = useState('');
  const [profitFilter, setProfitFilter] = useState('all');
  const [payStatusFilter, setPayStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'fullName' | 'totalRevenue' | 'grossProfitOrLoss' | 'approvedHours'>('grossProfitOrLoss');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Client Collections State
  const [billings, setBillings] = useState<any[]>([]);
  const [colLoading, setColLoading] = useState(false);
  const [newBillEmpId, setNewBillEmpId] = useState(employees[0]?.id || '');
  const [newBillClient, setNewBillClient] = useState('');
  const [newBillProject, setNewBillProject] = useState('');
  const [newBillStart, setNewBillStart] = useState(`${todayISO.slice(0, 7)}-01`);
  const [newBillEnd, setNewBillEnd] = useState(todayISO);
  const [creatingBill, setCreatingBill] = useState(false);

  // Record Client Payment Modal/Inline
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmt, setPayAmt] = useState('');
  const [payDate, setPayDate] = useState(todayISO);
  const [payMethod, setPayMethod] = useState<'NEFT' | 'RTGS' | 'IMPS' | 'UPI' | 'BANK_TRANSFER'>('NEFT');
  const [payRef, setPayRef] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);

  const buildQuery = useCallback((): string | null => {
    const qs = new URLSearchParams();
    if (period === 'custom') {
      if (!customFrom || !customTo || customFrom > customTo) {
        setErr('Please enter a valid From and To date.');
        return null;
      }
      qs.set('period', 'custom');
      qs.set('from', customFrom);
      qs.set('to', customTo);
    } else if (period === 'month_wise') {
      qs.set('month', monthWise);
    } else {
      qs.set('period', period);
    }
    if (empFilter) qs.set('employeeId', empFilter);
    if (mgrFilter) qs.set('managerId', mgrFilter);
    if (profitFilter !== 'all') qs.set('profitFilter', profitFilter);
    if (payStatusFilter !== 'all') qs.set('paymentStatus', payStatusFilter);
    if (search.trim()) qs.set('search', search.trim());
    return qs.toString();
  }, [period, customFrom, customTo, monthWise, empFilter, mgrFilter, profitFilter, payStatusFilter, search]);

  const loadFinance = useCallback(async () => {
    const qs = buildQuery();
    if (qs === null) return;
    setErr('');
    setLoading(true);
    try {
      const res = await apiRequest<any>(`/api/admin/finance/overview?${qs}`);
      setData(res);
      setPage(1);
    } catch (e: any) {
      setErr(e?.message || 'Unable to load financial overview.');
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  const loadCollections = useCallback(async () => {
    setColLoading(true);
    try {
      const res = await apiRequest<{ billings: any[] }>('/api/admin/finance/collections');
      setBillings(res.billings || []);
    } catch {
      setBillings([]);
    } finally {
      setColLoading(false);
    }
  }, []);

  useEffect(() => {
    if (period !== 'custom') {
      loadFinance();
    }
  }, [period, monthWise, empFilter, mgrFilter, profitFilter, payStatusFilter, loadFinance]);

  useEffect(() => {
    if (subTab === 'collections') {
      loadCollections();
    }
  }, [subTab, loadCollections]);

  const sortedRows = useMemo(() => {
    const rows: any[] = [...(data?.employees || [])];
    rows.sort((a, b) => {
      const va = a[sortBy];
      const vb = b[sortBy];
      if (typeof va === 'string' && typeof vb === 'string') {
        return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortDir === 'asc' ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
    return rows;
  }, [data?.employees, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const pagedRows = sortedRows.slice((page - 1) * pageSize, page * pageSize);

  const handleCreateBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBillEmpId) return;
    setCreatingBill(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/finance/billings', {
        method: 'POST',
        body: {
          employeeId: newBillEmpId,
          clientName: newBillClient.trim(),
          projectName: newBillProject.trim() || undefined,
          periodStart: newBillStart,
          periodEnd: newBillEnd,
        },
      });
      setMsg(res.message);
      setNewBillClient('');
      setNewBillProject('');
      await Promise.all([loadCollections(), loadFinance()]);
    } catch (e: any) {
      setErr(e?.message || 'Unable to create client billing record.');
    } finally {
      setCreatingBill(false);
    }
  };

  const handleRecordClientPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setRecordingPay(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/finance/payments', {
        method: 'POST',
        body: {
          billingId: payTarget.id,
          idempotencyKey: `CLIPAY_${payTarget.id.slice(0, 8)}_${Date.now()}`,
          amountReceived: Number(payAmt),
          paymentDate: payDate,
          paymentMethod: payMethod,
          transactionReference: payRef.trim(),
          remarks: payRemarks.trim() || undefined,
        },
      });
      setMsg(res.message);
      setPayTarget(null);
      setPayAmt('');
      setPayRef('');
      setPayRemarks('');
      await Promise.all([loadCollections(), loadFinance()]);
    } catch (e: any) {
      setErr(e?.message || 'Unable to record client payment.');
    } finally {
      setRecordingPay(false);
    }
  };

  const s = data?.summary;

  return (
    <div className="space-y-5">
      {/* Header & Sub-tab Switch */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Revenue, Salary, Profit &amp; Loss Management
            </h2>
            <p className="text-xs text-[#64748B]">
              Period: {data?.period?.from || '—'} to {data?.period?.to || '—'} (Asia/Kolkata) · Confidential Admin View
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              <button
                type="button"
                onClick={() => setSubTab('pnl')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  subTab === 'pnl' ? 'bg-[#1D4ED8] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Employee P&amp;L
              </button>
              <button
                type="button"
                onClick={() => setSubTab('collections')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  subTab === 'collections'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Client Revenue Collection
              </button>
            </div>
            {subTab === 'pnl' && (
              <>
                <button
                  type="button"
                  disabled={!data}
                  onClick={() =>
                    exportRowsToCsv(
                      `lcaptech-pnl-${data?.period?.from || 'report'}.csv`,
                      sortedRows
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                >
                  <Download className="w-3.5 h-3.5 text-[#1D4ED8]" /> CSV
                </button>
                <button
                  type="button"
                  disabled={!data}
                  onClick={() =>
                    exportRowsToExcel(
                      `lcaptech-pnl-${data?.period?.from || 'report'}.xlsx`,
                      'Profit & Loss',
                      sortedRows
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Excel
                </button>
                <button
                  type="button"
                  disabled={!data}
                  onClick={() => {
                    const qs = buildQuery();
                    if (qs !== null) window.open(`/api/admin/finance/export/pdf?${qs}`, '_blank');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <FileText className="w-3.5 h-3.5" /> PDF
                </button>
              </>
            )}
          </div>
        </div>

        {/* Advanced Date & Dimension Filters */}
        {subTab === 'pnl' && (
          <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-[#F1F5F9] text-xs">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as FinPeriodPreset)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-medium"
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="prev_month">Last Month</option>
              <option value="last_3_months">Last 3 Months</option>
              <option value="fy">This Financial Year</option>
              <option value="all">All Time</option>
              <option value="month_wise">Month &amp; Year</option>
              <option value="custom">Custom Date Range</option>
            </select>

            {period === 'month_wise' && (
              <input
                type="month"
                value={monthWise}
                onChange={(e) => setMonthWise(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
              />
            )}

            {period === 'custom' && (
              <>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                />
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={loadFinance}
                  className="rounded-xl bg-[#1D4ED8] px-3 py-2 font-semibold text-white"
                >
                  Apply
                </button>
              </>
            )}

            <select
              value={empFilter}
              onChange={(e) => setEmpFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <option value="">All Employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName}
                </option>
              ))}
            </select>

            <select
              value={mgrFilter}
              onChange={(e) => setMgrFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <option value="">All Managers</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>

            <select
              value={profitFilter}
              onChange={(e) => setProfitFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <option value="all">All P&amp;L</option>
              <option value="profitable">Profitable</option>
              <option value="loss">Loss-Making</option>
              <option value="breakeven">Break-Even</option>
            </select>

            <select
              value={payStatusFilter}
              onChange={(e) => setPayStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <option value="all">All Salary Statuses</option>
              <option value="PAID">Salary Paid</option>
              <option value="PARTIAL">Partial Paid</option>
              <option value="UNPAID">Salary Unpaid</option>
            </select>

            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search employee or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadFinance()}
                className="w-full rounded-xl border border-[#E2E8F0] pl-8 pr-3 py-2"
              />
            </div>

            <button
              type="button"
              onClick={loadFinance}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-semibold text-[#0F172A]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        )}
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

      {subTab === 'pnl' ? (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-5"
        >
          {/* Company Totals Strip */}
          {s && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
              <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
                <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                  {formatInr(s.totalRevenueEarned)}
                </p>
                <p className="text-[10px] text-[#64748B]">{s.totalBillableHours}h billable</p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <p className="text-[11px] font-medium text-[#64748B]">Salary Expense</p>
                <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                  {formatInr(s.totalSalaryExpense)}
                </p>
                <p className="text-[10px] text-[#64748B]">
                  Paid: {formatInr(s.totalSalaryPaid)} · Pend: {formatInr(s.totalPendingSalary)}
                </p>
              </div>
              <div
                className={`rounded-2xl border p-4 ${
                  s.grossProfitOrLoss >= 0
                    ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                    : 'border-red-200 bg-red-50/60'
                }`}
              >
                <p
                  className={`text-[11px] font-medium flex items-center gap-1 ${
                    s.grossProfitOrLoss >= 0 ? 'text-[#047857]' : 'text-red-700'
                  }`}
                >
                  {s.grossProfitOrLoss >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  <span>{s.grossProfitOrLoss >= 0 ? 'Gross Profit' : 'Gross Loss'}</span>
                </p>
                <p
                  className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                    s.grossProfitOrLoss >= 0 ? 'text-[#047857]' : 'text-red-700'
                  }`}
                >
                  {formatInr(s.grossProfitOrLoss)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <p className="text-[11px] font-medium text-[#64748B]">Overall Profit Margin</p>
                <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                  {s.overallProfitMarginPercent !== null ? `${s.overallProfitMarginPercent}%` : '—'}
                </p>
                <p className="text-[10px] text-[#64748B]">Total Profit ÷ Total Revenue</p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <p className="text-[11px] font-medium text-[#64748B]">Client Collections</p>
                <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                  {formatInr(s.totalClientPaymentsReceived)}
                </p>
                <p className="text-[10px] text-[#B45309]">
                  Outstanding: {formatInr(s.outstandingClientPayments)}
                </p>
              </div>
            </div>
          )}

          {/* Employee-Wise P&L Table */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-8 flex justify-center text-xs text-[#64748B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('fullName');
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                          }}
                          className="hover:text-[#0F172A]"
                        >
                          Employee
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold">Manager</th>
                      <th className="py-3 px-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('approvedHours');
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                          }}
                        >
                          Appr / Bill Hrs
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold">Sal / Bill Rate</th>
                      <th className="py-3 px-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('totalRevenue');
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                          }}
                        >
                          Revenue
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold">Salary Exp</th>
                      <th className="py-3 px-3 font-semibold">Paid / Pend</th>
                      <th className="py-3 px-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('grossProfitOrLoss');
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                          }}
                        >
                          Gross P&amp;L
                        </button>
                      </th>
                      <th className="py-3 px-3 font-semibold">Margin</th>
                      <th className="py-3 px-3 font-semibold text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {pagedRows.map((row) => (
                      <tr key={row.employeeId} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-[#0F172A]">{row.fullName}</p>
                          <p className="text-[11px] text-[#64748B]">{row.employeeCode}</p>
                        </td>
                        <td className="py-2.5 px-3 text-[#475569]">{row.managerName}</td>
                        <td className="py-2.5 px-3 tabular-nums">
                          {row.approvedHours}h / {row.billableHours}h
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[11px]">
                          <div>Sal: {row.salaryRate !== null ? `${formatInr(row.salaryRate)}/h` : '—'}</div>
                          <div className="text-[#1D4ED8]">
                            Bill:{' '}
                            {row.billingRate !== null
                              ? `${formatInr(row.billingRate)}/h`
                              : 'Rate Not Configured'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums font-semibold text-[#1D4ED8]">
                          {formatInr(row.totalRevenue)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[#0F172A]">
                          {formatInr(row.totalSalaryExpense)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[11px]">
                          <span className="text-emerald-700">{formatInr(row.salaryPaid)}</span> /{' '}
                          <span className="text-amber-700">{formatInr(row.pendingSalary)}</span>
                        </td>
                        <td
                          className={`py-2.5 px-3 tabular-nums font-bold ${
                            row.grossProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {formatInr(row.grossProfitOrLoss)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          {row.profitMarginPercent !== null
                            ? `${row.profitMarginPercent}%`
                            : 'Rate Not Configured'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => onViewEmployeeFinance(row.employeeId)}
                            className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-2.5 py-1 font-semibold text-[#1D4ED8]"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                    {pagedRows.length === 0 && (
                      <tr>
                        <td colSpan={10} className="py-8 text-center text-[#64748B]">
                          No employee financial records match these filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-2.5 text-xs text-[#64748B]">
                <span>
                  Page {page} of {totalPages} ({sortedRows.length} employees)
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 disabled:opacity-50"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      ) : (
        /* Client Revenue Collection Sub-Tab */
        <div className="space-y-5">
          <form
            onSubmit={handleCreateBilling}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-3 text-xs"
          >
            <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#1D4ED8]" />
              <span>Generate Client Billing from Unbilled Approved Work Logs</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <select
                required
                value={newBillEmpId}
                onChange={(e) => setNewBillEmpId(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <option value="">Select Employee</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={newBillClient}
                onChange={(e) => setNewBillClient(e.target.value)}
                placeholder="Client Name *"
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                type="text"
                value={newBillProject}
                onChange={(e) => setNewBillProject(e.target.value)}
                placeholder="Project Name (Optional)"
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                type="date"
                required
                value={newBillStart}
                onChange={(e) => setNewBillStart(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                type="date"
                required
                value={newBillEnd}
                onChange={(e) => setNewBillEnd(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={creatingBill}
              className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {creatingBill ? 'Generating…' : 'Create Client Billing Record'}
            </button>
          </form>

          {/* Billings & Collections Table */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#1D4ED8]" />
                <span>Client Invoices &amp; Payments Received</span>
              </h3>
              <button
                type="button"
                onClick={() => exportRowsToCsv('lcaptech-client-collections.csv', billings)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#0F172A]"
              >
                <Download className="w-3.5 h-3.5 text-[#1D4ED8]" /> Export CSV
              </button>
            </div>
            {colLoading ? (
              <div className="p-8 flex justify-center text-xs text-[#64748B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
              </div>
            ) : billings.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Client / Project</th>
                      <th className="py-2.5 px-4 font-semibold">Employee</th>
                      <th className="py-2.5 px-4 font-semibold">Period</th>
                      <th className="py-2.5 px-4 font-semibold">Billable Amt</th>
                      <th className="py-2.5 px-4 font-semibold">Received</th>
                      <th className="py-2.5 px-4 font-semibold">Outstanding</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {billings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-4">
                          <p className="font-bold text-[#0F172A]">{b.clientName}</p>
                          <p className="text-[11px] text-[#64748B]">{b.projectName || '—'}</p>
                        </td>
                        <td className="py-2.5 px-4">
                          {b.employeeName} ({b.employeeCode})
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {b.periodStart} → {b.periodEnd}
                        </td>
                        <td className="py-2.5 px-4 font-semibold tabular-nums">
                          {formatInr(b.totalBillableAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-emerald-700 font-semibold tabular-nums">
                          {formatInr(b.amountReceived)}
                        </td>
                        <td className="py-2.5 px-4 text-amber-700 font-bold tabular-nums">
                          {formatInr(b.outstandingAmount)}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              b.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700'
                                : b.paymentStatus === 'PARTIAL'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {b.paymentStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {b.outstandingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayTarget(b);
                                setPayAmt(String(b.outstandingAmount));
                                setPayDate(todayISO);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-2.5 py-1 font-semibold text-white"
                            >
                              <IndianRupee className="w-3 h-3" /> Record Receipt
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-8 text-center text-xs text-[#64748B]">
                No client billing records created yet.
              </p>
            )}
          </div>

          {/* Record Client Payment Form Modal */}
          {payTarget && (
            <form
              onSubmit={handleRecordClientPayment}
              className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/40 p-5 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-heading text-sm font-bold text-[#0F172A]">
                  Record Client Payment · {payTarget.clientName} (Outstanding:{' '}
                  {formatInr(payTarget.outstandingAmount)})
                </h4>
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="text-[#64748B] hover:text-[#0F172A]"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Amount Received (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={payTarget.outstandingAmount}
                    required
                    value={payAmt}
                    onChange={(e) => setPayAmt(e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Method *</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as any)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
                  >
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="IMPS">IMPS</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Transaction Reference *</label>
                  <input
                    type="text"
                    required
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="UTR / Ref"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
                  />
                </div>
              </div>
              <input
                type="text"
                value={payRemarks}
                onChange={(e) => setPayRemarks(e.target.value)}
                placeholder="Remarks (Optional)"
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2"
              />
              <button
                type="submit"
                disabled={recordingPay}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 font-bold text-white disabled:opacity-50"
              >
                {recordingPay ? 'Recording…' : 'Confirm Client Payment'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
