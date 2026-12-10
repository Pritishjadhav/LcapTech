import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2, X, XCircle } from 'lucide-react';
import { apiRequest } from '../api/client';

interface ManagerLeaveApprovalsPanelProps {
  onDecisionMade?: () => void;
}

export function ManagerLeaveApprovalsPanel({ onDecisionMade }: ManagerLeaveApprovalsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<string>('PENDING_MANAGER_APPROVAL');
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [modalAction, setModalAction] = useState<{
    mode: 'approve' | 'reject';
    req: any;
  } | null>(null);
  const [reasonOrRemarks, setReasonOrRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await apiRequest<{ requests: any[] }>(`/api/leaves/manager/requests${qs}`);
      setRequests(res.requests || []);
    } catch (e: any) {
      setErr(e?.message || 'Unable to load leave requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleConfirmDecision = async () => {
    if (!modalAction) return;
    if (modalAction.mode === 'reject' && !reasonOrRemarks.trim()) {
      setErr('A rejection reason is required.');
      return;
    }
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const endpoint =
        modalAction.mode === 'approve'
          ? `/api/leaves/manager/${modalAction.req.id}/approve`
          : `/api/leaves/manager/${modalAction.req.id}/reject`;
      const res = await apiRequest<{ message: string }>(endpoint, {
        method: 'POST',
        body:
          modalAction.mode === 'approve'
            ? { remarks: reasonOrRemarks.trim() || undefined }
            : { reason: reasonOrRemarks.trim() },
      });
      setMsg(res.message);
      setModalAction(null);
      setReasonOrRemarks('');
      await loadRequests();
      onDecisionMade?.();
    } catch (e: any) {
      setErr(e?.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#0F172A]">Leave Approvals</h2>
          <p className="text-xs text-[#64748B]">
            Review leave requests from employees assigned to you. Manager approval is final.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
        >
          <option value="PENDING_MANAGER_APPROVAL">Pending Approval</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All Requests</option>
        </select>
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
                  <th className="py-3 px-4 font-semibold">Leave Type</th>
                  <th className="py-3 px-4 font-semibold">Dates</th>
                  <th className="py-3 px-4 font-semibold">Days</th>
                  <th className="py-3 px-4 font-semibold">Available Bal</th>
                  <th className="py-3 px-4 font-semibold">Reason</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0F172A]">{r.employeeName}</p>
                      <p className="text-[11px] text-[#64748B]">{r.employeeCode}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-[#0F172A]">{r.leaveType}</span>
                      <p className="text-[11px] text-[#64748B]">
                        {r.durationType === 'HALF_DAY' ? 'Half Day' : 'Full Day'}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#0F172A]">
                      {r.fromDate === r.toDate ? r.fromDate : `${r.fromDate} → ${r.toDate}`}
                      <p className="text-[10px] text-[#64748B]">
                        Applied: {new Date(r.appliedAt).toLocaleDateString('en-IN')}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-bold tabular-nums">{r.totalDays}d</td>
                    <td className="py-3 px-4 font-semibold text-[#1D4ED8] tabular-nums">
                      {r.availableBalance}d
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="truncate text-[#475569]">{r.reason}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          r.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : r.status === 'REJECTED'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {r.status === 'PENDING_MANAGER_APPROVAL' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setReasonOrRemarks('');
                              setModalAction({ mode: 'approve', req: r });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Leave</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReasonOrRemarks('');
                              setModalAction({ mode: 'reject', req: r });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 text-[11px] font-semibold text-red-700"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject Leave</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">Processed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-xs text-[#64748B]">
            No leave requests match this filter.
          </p>
        )}
      </div>

      {/* Confirmation Modal */}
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
                  {modalAction.mode === 'approve' ? 'Confirm Leave Approval' : 'Confirm Leave Rejection'}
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
                  <strong>Employee:</strong> {modalAction.req.employeeName} ({modalAction.req.employeeCode})
                </p>
                <p>
                  <strong>Leave:</strong> {modalAction.req.leaveType} · {modalAction.req.fromDate} to{' '}
                  {modalAction.req.toDate} ({modalAction.req.totalDays} day(s))
                </p>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  {modalAction.mode === 'approve' ? 'Manager Remarks (Optional)' : 'Rejection Reason *'}
                </label>
                <textarea
                  rows={3}
                  required={modalAction.mode === 'reject'}
                  value={reasonOrRemarks}
                  onChange={(e) => setReasonOrRemarks(e.target.value)}
                  placeholder={
                    modalAction.mode === 'approve'
                      ? 'Optional remarks...'
                      : 'Enter reason for rejecting this leave request...'
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                />
              </div>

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
