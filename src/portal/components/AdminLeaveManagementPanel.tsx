import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import { apiRequest } from '../api/client';

interface AdminLeaveManagementPanelProps {
  employees: any[];
  todayISO: string;
  onLeaveUpdated?: () => void;
}

export function AdminLeaveManagementPanel({
  employees,
  todayISO,
  onLeaveUpdated,
}: AdminLeaveManagementPanelProps) {
  const [period, setPeriod] = useState<'month' | 'prev_month' | 'all' | 'custom'>('month');
  const [fromDate, setFromDate] = useState(`${todayISO.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(todayISO);
  const [employeeId, setEmployeeId] = useState('');
  const [status, setStatus] = useState('');
  const [leaveType, setLeaveType] = useState('');

  const [requests, setRequests] = useState<any[]>([]);
  const [periodLabel, setPeriodLabel] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [modalAction, setModalAction] = useState<{
    mode: 'approve' | 'reject';
    req: any;
  } | null>(null);
  const [remarksOrReason, setRemarksOrReason] = useState('');
  const [allowOverride, setAllowOverride] = useState(false);
  const [busy, setBusy] = useState(false);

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
  }, [period, fromDate, toDate, employeeId, status, leaveType]);

  useEffect(() => {
    if (period !== 'custom') {
      loadLeaveRecords();
    }
  }, [period, employeeId, status, leaveType, loadLeaveRecords]);

  const handleConfirmDecision = async () => {
    if (!modalAction) return;
    if (modalAction.mode === 'reject' && !remarksOrReason.trim()) {
      setErr('A rejection reason is required.');
      return;
    }
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const endpoint =
        modalAction.mode === 'approve'
          ? `/api/leaves/admin/${modalAction.req.id}/approve`
          : `/api/leaves/admin/${modalAction.req.id}/reject`;
      const res = await apiRequest<{ message: string }>(endpoint, {
        method: 'POST',
        body:
          modalAction.mode === 'approve'
            ? { remarks: remarksOrReason.trim() || undefined, allowOverride }
            : { reason: remarksOrReason.trim() },
      });
      setMsg(res.message);
      setModalAction(null);
      setRemarksOrReason('');
      setAllowOverride(false);
      await loadLeaveRecords();
      onLeaveUpdated?.();
    } catch (e: any) {
      setErr(e?.message || 'Leave action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Admin Leave Management &amp; Approvals
            </h2>
            <p className="text-xs text-[#64748B]">
              Period: {periodLabel || 'Current Month'} · All employee leave requests are reviewed and approved directly by Admin.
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
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
          >
            <option value="">All Statuses</option>
            <option value="PENDING_ADMIN_APPROVAL">Pending Admin Approval</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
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
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Leave Dates</th>
                  <th className="py-3 px-4 font-semibold">Days</th>
                  <th className="py-3 px-4 font-semibold">Reason</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Avail Bal</th>
                  <th className="py-3 px-4 font-semibold text-right">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {requests.map((r) => {
                  const isPending =
                    r.status === 'PENDING_ADMIN_APPROVAL' ||
                    r.status === 'PENDING_MANAGER_APPROVAL';
                  return (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#0F172A]">{r.employeeName}</p>
                        <p className="text-[11px] text-[#64748B]">{r.employeeCode}</p>
                      </td>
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
                      <td className="py-3 px-4 max-w-xs">
                        <p className="truncate text-[#475569]">{r.reason}</p>
                        {r.rejectionReason && (
                          <p className="text-[10px] text-red-600 truncate">{r.rejectionReason}</p>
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
                      <td className="py-3 px-4 font-bold tabular-nums text-[#1D4ED8]">
                        {r.remainingBalance}d
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isPending ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setRemarksOrReason('');
                                setAllowOverride(false);
                                setModalAction({ mode: 'approve', req: r });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRemarksOrReason('');
                                setModalAction({ mode: 'reject', req: r });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 text-[11px] font-semibold text-red-700"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#64748B]">
                            {r.adminDecisionAt
                              ? new Date(r.adminDecisionAt).toLocaleDateString('en-IN')
                              : 'Processed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-xs text-[#64748B]">
            No leave records match the selected filters.
          </p>
        )}
      </div>

      {/* Admin Approval / Rejection Confirmation Modal */}
      <AnimatePresence>
        {modalAction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !busy && setModalAction(null)}
              className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 text-xs"
            >
              <div className="flex items-start justify-between">
                <h3 className="font-heading text-base font-bold text-[#0F172A]">
                  {modalAction.mode === 'approve'
                    ? 'Confirm Leave Approval'
                    : 'Confirm Leave Rejection'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalAction(null)}
                  className="text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1">
                <p>
                  <strong>Employee:</strong> {modalAction.req.employeeName} (
                  {modalAction.req.employeeCode})
                </p>
                <p>
                  <strong>Leave:</strong> {modalAction.req.leaveType} · {modalAction.req.fromDate}{' '}
                  to {modalAction.req.toDate} ({modalAction.req.totalDays} day(s))
                </p>
                <p>
                  <strong>Available Balance:</strong> {modalAction.req.remainingBalance} day(s)
                </p>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  {modalAction.mode === 'approve'
                    ? 'Admin Remarks (Optional)'
                    : 'Rejection Reason *'}
                </label>
                <textarea
                  rows={3}
                  required={modalAction.mode === 'reject'}
                  value={remarksOrReason}
                  onChange={(e) => setRemarksOrReason(e.target.value)}
                  placeholder={
                    modalAction.mode === 'approve'
                      ? 'Optional approval remarks...'
                      : 'Enter reason for rejecting this leave request...'
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                />
              </div>

              {modalAction.mode === 'approve' && (
                <label className="flex items-center gap-2 text-[11px] text-[#475569]">
                  <input
                    type="checkbox"
                    checked={allowOverride}
                    onChange={(e) => setAllowOverride(e.target.checked)}
                    className="rounded border-[#CBD5E1]"
                  />
                  <span>Allow Admin balance override if requested days exceed remaining balance</span>
                </label>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setModalAction(null)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 font-semibold text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmDecision}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold text-white disabled:opacity-50 ${
                    modalAction.mode === 'approve'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {modalAction.mode === 'approve' ? 'Approve Leave' : 'Reject Leave'}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
