import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { apiRequest } from '../api/client';

interface AdminLeaveManagementPanelProps {
  employees: any[];
  managers: any[];
  todayISO: string;
}

export function AdminLeaveManagementPanel({
  employees,
  managers,
  todayISO,
}: AdminLeaveManagementPanelProps) {
  const [period, setPeriod] = useState<'month' | 'prev_month' | 'all' | 'custom'>('month');
  const [fromDate, setFromDate] = useState(`${todayISO.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(todayISO);
  const [employeeId, setEmployeeId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [status, setStatus] = useState('');
  const [leaveType, setLeaveType] = useState('');

  const [requests, setRequests] = useState<any[]>([]);
  const [periodLabel, setPeriodLabel] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLeaveRecords = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (period === 'custom' && fromDate && toDate) {
        qs.set('from', fromDate);
        qs.set('to', toDate);
      } else {
        qs.set('period', period);
      }
      if (employeeId) qs.set('employeeId', employeeId);
      if (managerId) qs.set('managerId', managerId);
      if (status) qs.set('status', status);
      if (leaveType) qs.set('leaveType', leaveType);

      const res = await apiRequest<{ period: { from: string; to: string }; requests: any[] }>(
        `/api/leaves/admin/requests?${qs.toString()}`
      );
      setRequests(res.requests || []);
      setPeriodLabel(`${res.period?.from || '—'} to ${res.period?.to || '—'}`);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [period, fromDate, toDate, employeeId, managerId, status, leaveType]);

  useEffect(() => {
    if (period !== 'custom') {
      loadLeaveRecords();
    }
  }, [period, employeeId, managerId, status, leaveType, loadLeaveRecords]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Company-Wide Leave Management
            </h2>
            <p className="text-xs text-[#64748B]">
              Period: {periodLabel || 'Current Month'} · Manager approval is final; Admin monitors all balances &amp; decisions.
            </p>
          </div>
          <button
            type="button"
            onClick={loadLeaveRecords}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2 text-xs">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as any)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
          >
            <option value="month">This Month</option>
            <option value="prev_month">Last Month</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Date Range</option>
          </select>

          {period === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={loadLeaveRecords}
                className="rounded-xl bg-[#1D4ED8] px-3 py-2 font-semibold text-white"
              >
                Apply
              </button>
            </>
          )}

          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
          >
            <option value="">All Employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.fullName} ({e.employeeCode})
              </option>
            ))}
          </select>

          <select
            value={managerId}
            onChange={(e) => setManagerId(e.target.value)}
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
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
          >
            <option value="">All Statuses</option>
            <option value="PENDING_MANAGER_APPROVAL">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
          >
            <option value="">Paid &amp; Unpaid</option>
            <option value="PAID">Paid Leave</option>
            <option value="UNPAID">Unpaid Leave</option>
          </select>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 flex justify-center text-xs text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
          </div>
        ) : requests.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Employee</th>
                  <th className="py-3 px-4 font-semibold">Reporting Manager</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Leave Dates</th>
                  <th className="py-3 px-4 font-semibold">Days</th>
                  <th className="py-3 px-4 font-semibold">Reason</th>
                  <th className="py-3 px-4 font-semibold">Decision</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Remaining Bal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0F172A]">{r.employeeName}</p>
                      <p className="text-[11px] text-[#64748B]">{r.employeeCode}</p>
                    </td>
                    <td className="py-3 px-4 text-[#475569]">{r.reportingManagerName}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-[#0F172A]">{r.leaveType}</span>
                      <p className="text-[10px] text-[#64748B]">
                        {r.durationType === 'HALF_DAY' ? 'Half Day' : 'Full Day'}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#0F172A]">
                      {r.fromDate === r.toDate ? r.fromDate : `${r.fromDate} → ${r.toDate}`}
                    </td>
                    <td className="py-3 px-4 font-bold tabular-nums">{r.totalDays}d</td>
                    <td className="py-3 px-4 max-w-xs truncate text-[#475569]">{r.reason}</td>
                    <td className="py-3 px-4 text-[11px] text-[#475569]">
                      {r.managerDecisionAt
                        ? new Date(r.managerDecisionAt).toLocaleDateString('en-IN')
                        : 'Pending'}
                      {r.rejectionReason && (
                        <p className="text-[10px] text-red-600 truncate max-w-[160px]">
                          {r.rejectionReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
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
                    <td className="py-3 px-4 text-right font-bold tabular-nums text-[#1D4ED8]">
                      {r.remainingBalance}d
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-xs text-[#64748B]">
            No leave records match the selected filters.
          </p>
        )}
      </div>
    </div>
  );
}
