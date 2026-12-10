import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../api/client';

interface AdminEmployeeFinanceTabProps {
  employeeId: string;
  todayISO: string;
}

function formatInr(val: number | string | null | undefined): string {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminEmployeeFinanceTab({ employeeId, todayISO }: AdminEmployeeFinanceTabProps) {
  const [period, setPeriod] = useState<'month' | 'prev_month' | 'all' | 'month_wise' | 'custom'>('month');
  const [monthWise, setMonthWise] = useState(todayISO.slice(0, 7));
  const [fromDate, setFromDate] = useState(`${todayISO.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(todayISO);

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (period === 'custom' && fromDate && toDate) {
        qs.set('from', fromDate);
        qs.set('to', toDate);
      } else if (period === 'month_wise') {
        qs.set('month', monthWise);
      } else {
        qs.set('period', period);
      }
      const res = await apiRequest<any>(
        `/api/admin/finance/employee/${employeeId}?${qs.toString()}`
      );
      setDetail(res);
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [employeeId, period, monthWise, fromDate, toDate]);

  useEffect(() => {
    if (period !== 'custom') {
      loadDetail();
    }
  }, [period, monthWise, loadDetail]);

  if (loading && !detail) {
    return (
      <div className="py-8 flex justify-center text-xs text-[#64748B]">
        <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
      </div>
    );
  }

  const s = detail?.summary;

  return (
    <div className="space-y-4 text-xs">
      {/* Period Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
        <span className="font-semibold text-[#0F172A]">
          Period: {detail?.period?.from || '—'} to {detail?.period?.to || '—'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as any)}
            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5"
          >
            <option value="month">This Month</option>
            <option value="prev_month">Last Month</option>
            <option value="all">All Time</option>
            <option value="month_wise">Month Wise</option>
            <option value="custom">Custom Range</option>
          </select>
          {period === 'month_wise' && (
            <input
              type="month"
              value={monthWise}
              onChange={(e) => setMonthWise(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1"
            />
          )}
          {period === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1"
              />
              <button
                type="button"
                onClick={loadDetail}
                className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 font-semibold text-white"
              >
                Apply
              </button>
            </>
          )}
        </div>
      </div>

      {/* Key Financial Metrics */}
      {detail && s && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-[10px] text-[#64748B]">Salary / Billing Rate</p>
              <p className="font-bold text-[#0F172A]">
                {detail.currentSalaryRate !== null ? `${formatInr(detail.currentSalaryRate)}/h` : 'Unset'} ·{' '}
                <span className="text-[#1D4ED8]">
                  {detail.currentBillingRate !== null
                    ? `${formatInr(detail.currentBillingRate)}/h`
                    : 'Rate Not Configured'}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-[10px] text-[#64748B]">Profit / Hour</p>
              <p
                className={`font-bold ${
                  (detail.profitPerHour ?? 0) >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {detail.profitPerHour !== null ? `${formatInr(detail.profitPerHour)}/hr` : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3">
              <p className="text-[10px] text-[#1D4ED8]">Revenue Generated ({s.totalApprovedHours}h)</p>
              <p className="font-bold text-[#0F172A]">{formatInr(s.totalRevenue)}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-[10px] text-[#64748B]">Salary Exp / Paid / Pend</p>
              <p className="font-bold text-[#0F172A]">
                {formatInr(s.totalSalaryExpense)}{' '}
                <span className="text-[10px] font-normal text-[#64748B]">
                  (Paid {formatInr(s.totalSalaryPaid)})
                </span>
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between ${
              s.grossProfitOrLoss >= 0
                ? 'border-[#A7F3D0] bg-[#ECFDF5]/60 text-[#047857]'
                : 'border-red-200 bg-red-50/70 text-red-700'
            }`}
          >
            <span className="font-bold">
              {s.grossProfitOrLoss >= 0 ? 'Gross Profit' : 'Gross Loss'}:{' '}
              {formatInr(s.grossProfitOrLoss)}
            </span>
            <span className="font-bold">
              Margin: {s.profitMarginPercent !== null ? `${s.profitMarginPercent}%` : 'Rate Not Configured'}
            </span>
          </div>

          {/* Date-Wise Financial Breakdown */}
          {detail.breakdown?.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Hrs</th>
                    <th className="py-2 px-3">Sal Rate</th>
                    <th className="py-2 px-3">Bill Rate</th>
                    <th className="py-2 px-3">Revenue</th>
                    <th className="py-2 px-3">Salary</th>
                    <th className="py-2 px-3">P&amp;L</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {detail.breakdown.map((b: any) => (
                    <tr key={b.id}>
                      <td className="py-2 px-3 font-semibold whitespace-nowrap">{b.workDate}</td>
                      <td className="py-2 px-3">{b.approvedHours}h</td>
                      <td className="py-2 px-3">{b.salaryRate ? formatInr(b.salaryRate) : '—'}</td>
                      <td className="py-2 px-3">{b.billingRate ? formatInr(b.billingRate) : 'Unset'}</td>
                      <td className="py-2 px-3 font-semibold text-[#1D4ED8]">{formatInr(b.revenue)}</td>
                      <td className="py-2 px-3">{formatInr(b.salaryExpense)}</td>
                      <td
                        className={`py-2 px-3 font-bold ${
                          b.grossProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {formatInr(b.grossProfitOrLoss)}
                      </td>
                      <td className="py-2 px-3">{b.paymentStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
