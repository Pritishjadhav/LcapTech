import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  ShieldAlert,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

export interface AccountTarget {
  type: 'employee' | 'manager';
  action: 'delete' | 'deactivate';
  id: string;
  fullName: string;
  code: string;
  assignedEmployees?: Array<{
    id: string;
    employeeCode: string;
    fullName: string;
    accountStatus?: string;
  }>;
  pendingApprovalsCount?: number;
}

interface AccountRemovalModalProps {
  target: AccountTarget | null;
  activeManagers?: Array<{
    id: string;
    managerCode: string;
    fullName: string;
    department?: string;
    accountStatus: string;
  }>;
  onClose: () => void;
  onSuccess: (message: string) => void | Promise<void>;
}

export function AccountRemovalModal({
  target,
  activeManagers = [],
  onClose,
  onSuccess,
}: AccountRemovalModalProps) {
  const shouldReduceMotion = useReducedMotion();
  const [phraseInput, setPhraseInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [resolutionMode, setResolutionMode] = useState<'' | 'TRANSFER' | 'UNASSIGN_TO_ADMIN'>('');
  const [targetManagerId, setTargetManagerId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [serverDependencies, setServerDependencies] = useState<{
    assignedEmployees: NonNullable<AccountTarget['assignedEmployees']>;
    pendingApprovalsCount: number;
  } | null>(null);

  useEffect(() => {
    setPhraseInput('');
    setCopied(false);
    setResolutionMode('');
    setTargetManagerId('');
    setBusy(false);
    setError('');
    setSuccessMsg('');
    setServerDependencies(null);
  }, [target?.id, target?.action]);

  useEffect(() => {
    if (!target) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && !successMsg) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [target, busy, successMsg, onClose]);

  if (!target) return null;

  const isDelete = target.action === 'delete';
  const expectedPhrase = `DELETE ${target.code}`;
  const phraseMatches = !isDelete || phraseInput.trim() === expectedPhrase;

  const assignedEmployees =
    serverDependencies?.assignedEmployees ?? target.assignedEmployees ?? [];
  const pendingApprovalsCount =
    serverDependencies?.pendingApprovalsCount ?? target.pendingApprovalsCount ?? 0;
  const hasDependencies =
    target.type === 'manager' && (assignedEmployees.length > 0 || pendingApprovalsCount > 0);

  const availableTransferManagers = activeManagers.filter(
    (m) => m.id !== target.id && m.accountStatus === 'ACTIVE'
  );

  const resolutionReady =
    !hasDependencies ||
    resolutionMode === 'UNASSIGN_TO_ADMIN' ||
    (resolutionMode === 'TRANSFER' && Boolean(targetManagerId));

  const canSubmit = phraseMatches && resolutionReady && !busy && !successMsg;

  const handleCopyPhrase = () => {
    navigator.clipboard.writeText(expectedPhrase);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError('');

    try {
      let res: { message: string };
      if (target.type === 'employee') {
        res = await apiRequest<{ message: string }>(`/api/admin/employees/${target.id}`, {
          method: 'DELETE',
          body: { confirmationPhrase: phraseInput.trim() },
        });
      } else if (isDelete) {
        res = await apiRequest<{ message: string }>(`/api/admin/managers/${target.id}`, {
          method: 'DELETE',
          body: {
            confirmationPhrase: phraseInput.trim(),
            ...(hasDependencies ? { resolutionMode, targetManagerId } : {}),
          },
        });
      } else {
        res = await apiRequest<{ message: string }>(
          `/api/admin/managers/${target.id}/deactivate`,
          {
            method: 'POST',
            body: hasDependencies ? { resolutionMode, targetManagerId } : {},
          }
        );
      }

      const finalMsg =
        res.message ||
        (isDelete
          ? `${target.fullName} removed successfully.`
          : `${target.fullName} deactivated successfully.`);
      setBusy(false);
      setSuccessMsg(finalMsg);

      window.setTimeout(async () => {
        await onSuccess(finalMsg);
        onClose();
      }, shouldReduceMotion ? 450 : 950);
    } catch (err: any) {
      setBusy(false);
      if (err?.data?.requiresResolution) {
        setServerDependencies({
          assignedEmployees: err.data.assignedEmployees || [],
          pendingApprovalsCount: err.data.pendingApprovalsCount || 0,
        });
      }
      setError(err?.message || 'Unable to complete the requested account action.');
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        {/* Light frosted-glass backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
          onClick={() => (!busy && !successMsg ? onClose() : null)}
          className="fixed inset-0 bg-[#F1F5F9]/75 backdrop-blur-[7px]"
          aria-hidden="true"
        />

        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-removal-title"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[24px] border border-[#E2E8F0] bg-white p-6 shadow-[0_24px_56px_-14px_rgba(15,23,42,0.14)] text-xs"
        >
          {successMsg ? (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="py-6 text-center space-y-3"
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h3
                id="account-removal-title"
                className="font-heading text-lg font-bold text-[#0F172A]"
              >
                {isDelete ? 'Account Removed' : 'Account Deactivated'}
              </h3>
              <p className="text-xs text-[#475569] max-w-sm mx-auto leading-relaxed">
                {successMsg}
              </p>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <motion.div
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : { scale: [1, 1.06, 1], rotate: [0, -3, 3, 0] }
                    }
                    transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1.5 }}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
                      isDelete
                        ? 'bg-[#FFF5F7] border-[#F5C2CC] text-[#BE123C]'
                        : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                    }`}
                  >
                    {isDelete ? (
                      <Trash2 className="h-5 w-5" />
                    ) : (
                      <UserMinus className="h-5 w-5" />
                    )}
                  </motion.div>
                  <div>
                    <h3
                      id="account-removal-title"
                      className="font-heading text-base sm:text-lg font-bold text-[#0F172A]"
                    >
                      {isDelete
                        ? `Confirm ${target.type === 'manager' ? 'Manager' : 'Employee'} Removal`
                        : 'Confirm Manager Deactivation'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      <strong className="text-[#0F172A]">{target.fullName}</strong> ·{' '}
                      <span className="font-mono font-semibold text-[#1D4ED8]">{target.code}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onClose}
                  className="rounded-xl p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Warning Banner */}
              <div className="rounded-2xl border border-[#F5C2CC] bg-[#FFF5F7] p-3.5 text-[11.5px] text-[#881337] space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#BE123C]" />
                  {isDelete
                    ? 'Account access will be permanently disabled & active sessions revoked.'
                    : 'Manager login will be disabled & active sessions revoked immediately.'}
                </p>
                <p className="text-[#9F1239]/90 leading-relaxed">
                  {target.type === 'employee'
                    ? 'All existing employee profiles, work logs, salary records, payment receipts, and audit history are safely preserved via soft archival when historical records exist.'
                    : 'All historical work logs, approval history, and audit records remain permanently preserved. You can reactivate a deactivated account later.'}
                </p>
              </div>

              {/* Manager Dependency Resolution Section */}
              {hasDependencies && (
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/70 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#1E3A8A] flex items-center gap-1.5">
                        <Users className="h-4 w-4 text-[#1D4ED8]" />
                        Resolve Assigned Team &amp; Pending Approvals
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#1E40AF]">
                        <strong>{assignedEmployees.length}</strong> assigned employee(s) and{' '}
                        <strong>{pendingApprovalsCount}</strong> pending work log approval(s)
                        must be handled before proceeding.
                      </p>
                    </div>
                  </div>

                  {assignedEmployees.length > 0 && (
                    <div className="max-h-28 overflow-y-auto rounded-xl border border-[#DBEAFE] bg-white divide-y divide-[#F1F5F9] px-3">
                      {assignedEmployees.map((emp) => (
                        <div
                          key={emp.id}
                          className="py-1.5 flex items-center justify-between text-[11px]"
                        >
                          <span className="font-medium text-[#0F172A]">{emp.fullName}</span>
                          <span className="font-mono text-[#64748B]">{emp.employeeCode}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="flex items-start gap-2.5 rounded-xl border border-[#DBEAFE] bg-white p-2.5 cursor-pointer hover:border-[#93C5FD]">
                      <input
                        type="radio"
                        name="mgrResolutionMode"
                        checked={resolutionMode === 'TRANSFER'}
                        onChange={() => setResolutionMode('TRANSFER')}
                        className="mt-0.5 text-[#1D4ED8]"
                      />
                      <div className="flex-1 space-y-2">
                        <span className="block font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <ArrowRightLeft className="h-3.5 w-3.5 text-[#1D4ED8]" />
                          Transfer employees &amp; pending approvals to another active manager
                        </span>
                        {resolutionMode === 'TRANSFER' && (
                          <select
                            required
                            value={targetManagerId}
                            onChange={(e) => setTargetManagerId(e.target.value)}
                            className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#1D4ED8] focus:outline-none"
                          >
                            <option value="">Select Receiving Active Manager</option>
                            {availableTransferManagers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.fullName} ({m.managerCode})
                                {m.department ? ` · ${m.department}` : ''}
                              </option>
                            ))}
                          </select>
                        )}
                        {resolutionMode === 'TRANSFER' && availableTransferManagers.length === 0 && (
                          <p className="text-[11px] text-[#BE123C]">
                            No other active managers available. Choose temporary unassignment below.
                          </p>
                        )}
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 rounded-xl border border-[#DBEAFE] bg-white p-2.5 cursor-pointer hover:border-[#93C5FD]">
                      <input
                        type="radio"
                        name="mgrResolutionMode"
                        checked={resolutionMode === 'UNASSIGN_TO_ADMIN'}
                        onChange={() => {
                          setResolutionMode('UNASSIGN_TO_ADMIN');
                          setTargetManagerId('');
                        }}
                        className="mt-0.5 text-[#1D4ED8]"
                      />
                      <div>
                        <span className="block font-semibold text-[#0F172A]">
                          Temporarily unassign employees &amp; route pending approvals to Admin
                        </span>
                        <span className="block text-[11px] text-[#64748B]">
                          Employees will have no reporting manager until reassigned, and pending
                          approvals move directly to the Admin Approval queue.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* Confirmation Phrase Input (for Delete) */}
              {isDelete && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-[#334155]">
                      Type or copy the confirmation phrase below:
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPhrase}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-white hover:bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] transition-colors"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#F5C2CC] bg-white px-3 py-2 font-mono text-xs font-bold tracking-wide text-[#BE123C] select-all">
                    {expectedPhrase}
                  </div>

                  <input
                    type="text"
                    value={phraseInput}
                    onChange={(e) => setPhraseInput(e.target.value)}
                    placeholder={`Enter ${expectedPhrase}`}
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 font-mono text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#F5C2CC] bg-[#FFF5F7] px-3.5 py-2.5 text-[11.5px] font-medium text-[#BE123C]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onClose}
                  className="rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#0F172A] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                    isDelete
                      ? 'border-[#F5C2CC] bg-gradient-to-b from-[#FFF5F7] to-[#FFE4E9] text-[#BE123C] hover:from-[#FFE4E9] hover:to-[#FFD6DF]'
                      : 'border-[#BFDBFE] bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                  }`}
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {busy
                      ? 'Processing...'
                      : isDelete
                        ? 'Confirm Removal'
                        : 'Confirm Deactivation'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
