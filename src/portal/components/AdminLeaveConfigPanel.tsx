import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';

interface AdminLeaveConfigPanelProps {
  employeeId: string;
  employeeName: string;
  todayISO: string;
}

export function AdminLeaveConfigPanel({
  employeeId,
  employeeName,
  todayISO,
}: AdminLeaveConfigPanelProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAlloc, setSavingAlloc] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [monthlyPaid, setMonthlyPaid] = useState('2');
  const [monthlyUnpaid, setMonthlyUnpaid] = useState('2');
  const [additionalLeaves, setAdditionalLeaves] = useState('0');
  const [carryForwardEnabled, setCarryForwardEnabled] = useState(false);
  const [carryForwardLimit, setCarryForwardLimit] = useState('0');
  const [effectiveFrom, setEffectiveFrom] = useState(`${todayISO.slice(0, 7)}-01`);
  const [effectiveTo, setEffectiveTo] = useState('');
  const [remarks, setRemarks] = useState('');

  const [customAllocs, setCustomAllocs] = useState<any[]>([]);
  const [balance, setBalance] = useState<any>(null);

  // Custom Monthly / Date-Range Allocation Form
  const [allocMonth, setAllocMonth] = useState(todayISO.slice(0, 7));
  const [allocFrom, setAllocFrom] = useState(`${todayISO.slice(0, 7)}-01`);
  const [allocTo, setAllocTo] = useState(todayISO);
  const [allocPaid, setAllocPaid] = useState('4');
  const [allocUnpaid, setAllocUnpaid] = useState('2');
  const [allocAdditional, setAllocAdditional] = useState('0');
  const [allocCarry, setAllocCarry] = useState('0');
  const [allocRemarks, setAllocRemarks] = useState('');

  // Direct Balance Adjustment Form
  const [adjMonth, setAdjMonth] = useState(todayISO.slice(0, 7));
  const [adjType, setAdjType] = useState<'PAID' | 'UNPAID'>('PAID');
  const [adjDelta, setAdjDelta] = useState('1');
  const [adjRemarks, setAdjRemarks] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await apiRequest<any>(`/api/leaves/admin/config/${employeeId}`);
      if (res.config) {
        setMonthlyPaid(String(res.config.monthlyPaidAllowance ?? 0));
        setMonthlyUnpaid(String(res.config.monthlyUnpaidAllowance ?? 0));
        setAdditionalLeaves(String(res.config.additionalLeaves ?? 0));
        setCarryForwardEnabled(Boolean(res.config.carryForwardEnabled));
        setCarryForwardLimit(String(res.config.carryForwardLimit ?? 0));
        setEffectiveFrom(res.config.effectiveFrom || `${todayISO.slice(0, 7)}-01`);
        setEffectiveTo(res.config.effectiveTo || '');
        setRemarks(res.config.remarks || '');
      }
      setCustomAllocs(res.customAllocations || []);
      setBalance(res.currentMonthBalance || null);
    } catch (e: any) {
      setErr(e?.message || 'Unable to load leave configuration.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, todayISO]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSaveBaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/leaves/admin/config/${employeeId}`, {
        method: 'PUT',
        body: {
          monthlyPaidAllowance: Number(monthlyPaid),
          monthlyUnpaidAllowance: Number(monthlyUnpaid),
          additionalLeaves: Number(additionalLeaves || 0),
          carryForwardEnabled,
          carryForwardLimit: Number(carryForwardLimit || 0),
          effectiveFrom,
          effectiveTo: effectiveTo || null,
          remarks: remarks.trim() || undefined,
        },
      });
      setMsg(res.message);
      await loadConfig();
    } catch (e: any) {
      setErr(e?.message || 'Failed to save leave configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomAlloc = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAlloc(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/leaves/admin/allocations/${employeeId}`,
        {
          method: 'POST',
          body: {
            monthKey: allocMonth || undefined,
            effectiveFrom: allocFrom,
            effectiveTo: allocTo,
            paidAllowance: Number(allocPaid),
            unpaidAllowance: Number(allocUnpaid),
            additionalLeaves: Number(allocAdditional || 0),
            carryForwardLeaves: Number(allocCarry || 0),
            remarks: allocRemarks.trim() || undefined,
          },
        }
      );
      setMsg(res.message);
      setAllocRemarks('');
      await loadConfig();
    } catch (e: any) {
      setErr(e?.message || 'Failed to add custom leave allocation.');
    } finally {
      setSavingAlloc(false);
    }
  };

  const handleDeleteAlloc = async (allocId: string) => {
    setErr('');
    try {
      await apiRequest(`/api/leaves/admin/allocations/${allocId}`, { method: 'DELETE' });
      await loadConfig();
    } catch (e: any) {
      setErr(e?.message || 'Unable to remove allocation.');
    }
  };

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjusting(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/leaves/admin/adjust-balance/${employeeId}`,
        {
          method: 'POST',
          body: {
            monthKey: adjMonth,
            leaveType: adjType,
            deltaDays: Number(adjDelta),
            remarks: adjRemarks.trim(),
          },
        }
      );
      setMsg(res.message);
      setAdjRemarks('');
      await loadConfig();
    } catch (e: any) {
      setErr(e?.message || 'Unable to adjust leave balance.');
    } finally {
      setAdjusting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-8 flex justify-center text-xs text-[#64748B]">
        <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {/* Current Month Live Balance Strip */}
      {balance && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="text-[10px] text-[#64748B]">Current Month Allocated</p>
            <p className="font-bold text-sm text-[#0F172A]">{balance.totalAllocated} days</p>
          </div>
          <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3">
            <p className="text-[10px] text-[#047857]">Approved Taken</p>
            <p className="font-bold text-sm text-[#047857]">{balance.approvedLeavesTaken} days</p>
          </div>
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3">
            <p className="text-[10px] text-[#1D4ED8]">Available Balance</p>
            <p className="font-bold text-sm text-[#1D4ED8]">{balance.availableLeaves} days</p>
          </div>
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-3">
            <p className="text-[10px] text-[#B45309]">Pending Approval</p>
            <p className="font-bold text-sm text-[#B45309]">{balance.pendingLeaveDays} days</p>
          </div>
        </div>
      )}

      {/* Base Monthly Leave Configuration */}
      <form
        onSubmit={handleSaveBaseConfig}
        className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/40 p-4 space-y-3"
      >
        <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
          Monthly Leave Allowance · {employeeName}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
              Paid Leave Allowance / Month
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="31"
              required
              value={monthlyPaid}
              onChange={(e) => setMonthlyPaid(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
              Unpaid Leave Allowance / Month
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="31"
              required
              value={monthlyUnpaid}
              onChange={(e) => setMonthlyUnpaid(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
              Additional Leaves
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={additionalLeaves}
              onChange={(e) => setAdditionalLeaves(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
              Effective Start Date
            </label>
            <input
              type="date"
              required
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
              Effective End Date (Optional)
            </label>
            <input
              type="date"
              value={effectiveTo}
              onChange={(e) => setEffectiveTo(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
              Carry-Forward Limit
            </label>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={carryForwardEnabled}
                onChange={(e) => setCarryForwardEnabled(e.target.checked)}
                className="rounded border-[#CBD5E1]"
              />
              <input
                type="number"
                step="0.5"
                min="0"
                disabled={!carryForwardEnabled}
                value={carryForwardLimit}
                onChange={(e) => setCarryForwardLimit(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 disabled:bg-[#F1F5F9]"
              />
            </div>
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
            Configuration Remarks
          </label>
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g. Standard monthly policy for senior consultant"
            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Monthly Leave Configuration'}
        </button>
      </form>

      {/* Customized Month / Date-Range Override */}
      <form
        onSubmit={handleAddCustomAlloc}
        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
      >
        <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
          Custom Month or Date-Range Leave Allocation
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Month (YYYY-MM)</label>
            <input
              type="month"
              value={allocMonth}
              onChange={(e) => setAllocMonth(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">From Date</label>
            <input
              type="date"
              required
              value={allocFrom}
              onChange={(e) => setAllocFrom(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">To Date</label>
            <input
              type="date"
              required
              value={allocTo}
              onChange={(e) => setAllocTo(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Paid Allowance</label>
            <input
              type="number"
              step="0.5"
              min="0"
              required
              value={allocPaid}
              onChange={(e) => setAllocPaid(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Unpaid Allowance</label>
            <input
              type="number"
              step="0.5"
              min="0"
              required
              value={allocUnpaid}
              onChange={(e) => setAllocUnpaid(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Additional</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={allocAdditional}
              onChange={(e) => setAllocAdditional(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Carry-Forward</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={allocCarry}
              onChange={(e) => setAllocCarry(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Remarks</label>
            <input
              type="text"
              value={allocRemarks}
              onChange={(e) => setAllocRemarks(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingAlloc}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-white hover:bg-[#EFF6FF] px-3.5 py-2 font-semibold text-[#1D4ED8]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{savingAlloc ? 'Adding…' : 'Add Custom Allocation'}</span>
        </button>

        {customAllocs.length > 0 && (
          <div className="pt-2 space-y-1.5">
            {customAllocs.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <span>
                  <strong>{a.monthKey || `${a.effectiveFrom} → ${a.effectiveTo}`}</strong> · Paid:{' '}
                  {a.paidAllowance}d · Unpaid: {a.unpaidAllowance}d · Add: {a.additionalLeaves}d ·
                  Carry: {a.carryForwardLeaves}d
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteAlloc(a.id)}
                  className="text-red-600 hover:text-red-700"
                  title="Remove custom allocation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* Edit / Adjust Employee Leave Balance (Audit Logged) */}
      <form
        onSubmit={handleAdjustBalance}
        className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
      >
        <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
          Edit / Adjust Leave Balance (Audit Recorded)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Month</label>
            <input
              type="month"
              required
              value={adjMonth}
              onChange={(e) => setAdjMonth(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Leave Type</label>
            <select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as 'PAID' | 'UNPAID')}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            >
              <option value="PAID">Paid Leave</option>
              <option value="UNPAID">Unpaid Leave</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Delta Days (+/-)</label>
            <input
              type="number"
              step="0.5"
              min="-31"
              max="31"
              required
              value={adjDelta}
              onChange={(e) => setAdjDelta(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Audit Reason *</label>
            <input
              type="text"
              required
              minLength={3}
              value={adjRemarks}
              onChange={(e) => setAdjRemarks(e.target.value)}
              placeholder="e.g. Comp-off credit"
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={adjusting}
          className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3.5 py-2 font-semibold text-[#0F172A] disabled:opacity-50"
        >
          {adjusting ? 'Adjusting…' : 'Apply Balance Adjustment'}
        </button>
      </form>
    </div>
  );
}
