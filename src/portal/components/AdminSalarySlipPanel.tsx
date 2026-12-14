import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  Loader2,
  Save,
} from 'lucide-react';
import { apiRequest, downloadAuthenticatedPdf } from '../api/client';
import {
  SalarySlipPreviewModal,
  type SalarySlipSnapshotUI,
} from './SalarySlipPreviewModal';

const MONTHS = [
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

function fmtInr(v: number): string {
  return `₹${Number(v || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminSalaryStructureCard({
  employeeId,
  todayISO,
  onNotify,
}: {
  employeeId: string;
  todayISO: string;
  onNotify: (msg: string, isErr?: boolean) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    effectiveFrom: todayISO,
    wagesPerDay: '',
    basicPlusDa: '0',
    basicPlusDaType: 'FIXED',
    hra: '0',
    hraType: 'FIXED',
    washingAllowance: '0',
    washingAllowanceType: 'FIXED',
    daIncludedInBasic: true,
    separateDa: '0',
    separateDaType: 'FIXED',
    overtimeRate: '0',
    miscAllowance: '0',
    otherEarnings: '0',
    pfContribution: '0',
    pfType: 'FIXED',
    professionalTax: '0',
    esicContribution: '0',
    esicType: 'FIXED',
    mlwfContribution: '0',
    insuranceDeduction: '0',
    tdsDeduction: '0',
    salaryAdvanceBalance: '0',
    salaryAdvanceRecovery: '0',
    lateCutting: '0',
    otherDeductions: '0',
    remarks: '',
  });

  const loadStructure = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ structures: any[] }>(
        `/api/admin/employees/${employeeId}/salary-structure`
      );
      const latest = res.structures?.[0];
      if (latest) {
        setForm({
          effectiveFrom: todayISO,
          wagesPerDay: latest.wagesPerDay !== null ? String(latest.wagesPerDay) : '',
          basicPlusDa: String(latest.basicPlusDa ?? 0),
          basicPlusDaType: latest.basicPlusDaType || 'FIXED',
          hra: String(latest.hra ?? 0),
          hraType: latest.hraType || 'FIXED',
          washingAllowance: String(latest.washingAllowance ?? 0),
          washingAllowanceType: latest.washingAllowanceType || 'FIXED',
          daIncludedInBasic: Boolean(latest.daIncludedInBasic),
          separateDa: String(latest.separateDa ?? 0),
          separateDaType: latest.separateDaType || 'FIXED',
          overtimeRate: String(latest.overtimeRate ?? 0),
          miscAllowance: String(latest.miscAllowance ?? 0),
          otherEarnings: String(latest.otherEarnings ?? 0),
          pfContribution: String(latest.pfContribution ?? 0),
          pfType: latest.pfType || 'FIXED',
          professionalTax: String(latest.professionalTax ?? 0),
          esicContribution: String(latest.esicContribution ?? 0),
          esicType: latest.esicType || 'FIXED',
          mlwfContribution: String(latest.mlwfContribution ?? 0),
          insuranceDeduction: String(latest.insuranceDeduction ?? 0),
          tdsDeduction: String(latest.tdsDeduction ?? 0),
          salaryAdvanceBalance: String(latest.salaryAdvanceBalance ?? 0),
          salaryAdvanceRecovery: String(latest.salaryAdvanceRecovery ?? 0),
          lateCutting: String(latest.lateCutting ?? 0),
          otherDeductions: String(latest.otherDeductions ?? 0),
          remarks: latest.remarks || '',
        });
      }
    } catch {
      // ignore initial empty state
    } finally {
      setLoading(false);
    }
  }, [employeeId, todayISO]);

  useEffect(() => {
    void loadStructure();
  }, [loadStructure]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/employees/${employeeId}/salary-structure`,
        {
          method: 'PUT',
          body: {
            ...form,
            wagesPerDay: form.wagesPerDay === '' ? null : Number(form.wagesPerDay),
          },
        }
      );
      onNotify(res.message || 'Salary structure saved.');
      await loadStructure();
    } catch (err: any) {
      onNotify(err.message || 'Failed to save salary structure.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
        <div>
          <h3 className="text-[16px] font-bold text-[#0F172A]">
            Salary Structure &amp; Statutory Deductions
          </h3>
          <p className="text-[12.5px] text-[#64748B]">
            Configure fixed or percentage-based allowances, overtime rate, advances, and statutory deductions.
          </p>
        </div>
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" /> : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Effective Date</label>
          <input
            type="date"
            required
            value={form.effectiveFrom}
            onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })}
            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Wages Per Day (₹, optional)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.wagesPerDay}
            onChange={(e) => setForm({ ...form, wagesPerDay: e.target.value })}
            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Overtime Rate (₹/hr)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.overtimeRate}
            onChange={(e) => setForm({ ...form, overtimeRate: e.target.value })}
            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
        </div>
      </div>

      <div>
        <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#1E40AF]">
          Earnings Components
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['basicPlusDa', 'basicPlusDaType', 'Basic + DA'],
              ['hra', 'hraType', 'House Rent Allowance (HRA)'],
              ['washingAllowance', 'washingAllowanceType', 'Washing Allowance'],
            ] as const
          ).map(([valKey, typeKey, label]) => (
            <div key={valKey}>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">{label}</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form[valKey]}
                  onChange={(e) => setForm({ ...form, [valKey]: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
                <select
                  value={form[typeKey]}
                  onChange={(e) => setForm({ ...form, [typeKey]: e.target.value })}
                  className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-[12px] font-semibold"
                >
                  <option value="FIXED">₹</option>
                  <option value="PERCENT">%</option>
                </select>
              </div>
            </div>
          ))}

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
              Miscellaneous Allowance (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.miscAllowance}
              onChange={(e) => setForm({ ...form, miscAllowance: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Other Earnings (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.otherEarnings}
              onChange={(e) => setForm({ ...form, otherEarnings: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>

          <div className="flex flex-col justify-end">
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={form.daIncludedInBasic}
                onChange={(e) => setForm({ ...form, daIncludedInBasic: e.target.checked })}
              />
              <span>DA already included in Basic + DA</span>
            </label>
          </div>

          {!form.daIncludedInBasic ? (
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                Separate Dearness Allowance
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.separateDa}
                  onChange={(e) => setForm({ ...form, separateDa: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
                <select
                  value={form.separateDaType}
                  onChange={(e) => setForm({ ...form, separateDaType: e.target.value })}
                  className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-[12px] font-semibold"
                >
                  <option value="FIXED">₹</option>
                  <option value="PERCENT">%</option>
                </select>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#B91C1C]">
          Statutory &amp; Other Deductions
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['pfContribution', 'pfType', 'Provident Fund (PF)'],
              ['esicContribution', 'esicType', 'ESIC Contribution'],
            ] as const
          ).map(([valKey, typeKey, label]) => (
            <div key={valKey}>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">{label}</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form[valKey]}
                  onChange={(e) => setForm({ ...form, [valKey]: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
                <select
                  value={form[typeKey]}
                  onChange={(e) => setForm({ ...form, [typeKey]: e.target.value })}
                  className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-[12px] font-semibold"
                >
                  <option value="FIXED">₹</option>
                  <option value="PERCENT">%</option>
                </select>
              </div>
            </div>
          ))}

          {(
            [
              ['professionalTax', 'Professional Tax (₹)'],
              ['mlwfContribution', 'MLWF Contribution (₹)'],
              ['insuranceDeduction', 'Insurance Deduction (₹)'],
              ['tdsDeduction', 'TDS Deduction (₹)'],
              ['salaryAdvanceBalance', 'Salary Advance Balance (₹)'],
              ['salaryAdvanceRecovery', 'Advance Recovery / Month (₹)'],
              ['lateCutting', 'Late Coming Deduction (₹)'],
              ['otherDeductions', 'Other Deductions (₹)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">{label}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>{saving ? 'Saving Structure...' : 'Save Salary Structure'}</span>
        </button>
      </div>
    </form>
  );
}

export function AdminSalarySlipsWorkspaceSection({
  employeeId,
  todayISO,
  onNotify,
}: {
  employeeId: string;
  todayISO: string;
  onNotify: (msg: string, isErr?: boolean) => void;
}) {
  const nowDate = new Date();
  const [month, setMonth] = useState(nowDate.getMonth() + 1);
  const [year, setYear] = useState(nowDate.getFullYear());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [overtimeHours, setOvertimeHours] = useState('0');
  const [adjustmentEarnings, setAdjustmentEarnings] = useState('0');
  const [adjustmentDeductions, setAdjustmentDeductions] = useState('0');
  const [adjustmentReason, setAdjustmentReason] = useState('');

  const [previewSnapshot, setPreviewSnapshot] = useState<SalarySlipSnapshotUI | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const [slips, setSlips] = useState<any[]>([]);
  const [activePreview, setActivePreview] = useState<{
    id?: string;
    snapshot: SalarySlipSnapshotUI;
  } | null>(null);

  const [payModalSlip, setPayModalSlip] = useState<any | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO);
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadSlips = useCallback(async () => {
    try {
      const res = await apiRequest<{ salarySlips: any[] }>(
        `/api/admin/salary-slips?employeeId=${encodeURIComponent(employeeId)}`
      );
      setSlips(res.salarySlips || []);
    } catch {
      setSlips([]);
    }
  }, [employeeId]);

  useEffect(() => {
    void loadSlips();
  }, [loadSlips]);

  const buildPayload = () => ({
    employeeId,
    month,
    year,
    ...(fromDate ? { fromDate } : {}),
    ...(toDate ? { toDate } : {}),
    overtimeHours: Number(overtimeHours || 0),
    adjustmentEarnings: Number(adjustmentEarnings || 0),
    adjustmentDeductions: Number(adjustmentDeductions || 0),
    adjustmentReason,
  });

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      const res = await apiRequest<{ preview: SalarySlipSnapshotUI }>(
        '/api/admin/salary-slips/preview',
        { method: 'POST', body: buildPayload() }
      );
      setPreviewSnapshot(res.preview);
      setActivePreview({ snapshot: res.preview });
    } catch (err: any) {
      onNotify(err.message || 'Failed to preview salary slip.', true);
    } finally {
      setPreviewing(false);
    }
  };

  const handleFinalize = async () => {
    if (finalizing) return;
    setFinalizing(true);
    try {
      const res = await apiRequest<{ message: string }>(
        '/api/admin/salary-slips/finalize',
        { method: 'POST', body: buildPayload() }
      );
      onNotify(res.message || 'Salary slip finalized.');
      setPreviewSnapshot(null);
      await loadSlips();
    } catch (err: any) {
      onNotify(err.message || 'Failed to finalize salary slip.', true);
    } finally {
      setFinalizing(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalSlip || recordingPay) return;
    setRecordingPay(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/salary-slips/${payModalSlip.id}/record-payment`,
        {
          method: 'POST',
          body: {
            amountPaid: Number(payAmount),
            paymentDate: payDate,
            paymentMethod: payMethod,
            transactionReference: payRef,
          },
        }
      );
      onNotify(res.message || 'Salary payment recorded.');
      setPayModalSlip(null);
      setPayRef('');
      await loadSlips();
    } catch (err: any) {
      onNotify(err.message || 'Failed to record payment.', true);
    } finally {
      setRecordingPay(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="border-b border-[#F1F5F9] pb-4">
          <h3 className="text-[16px] font-bold text-[#0F172A]">
            Generate Monthly PDF Salary Slip
          </h3>
          <p className="text-[12.5px] text-[#64748B]">
            Retrieve approved working hours, preview earnings and deductions, finalize an immutable slip, and download A4 PDF.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Salary Month</label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Salary Year</label>
            <input
              type="number"
              min="2020"
              max="2100"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Custom From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Custom To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Overtime Hours</label>
            <input
              type="number"
              step="0.25"
              min="0"
              value={overtimeHours}
              onChange={(e) => setOvertimeHours(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Adjustment Earnings (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={adjustmentEarnings}
              onChange={(e) => setAdjustmentEarnings(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Adjustment Deductions (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={adjustmentDeductions}
              onChange={(e) => setAdjustmentDeductions(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Adjustment Reason</label>
            <input
              type="text"
              placeholder="Optional remarks"
              value={adjustmentReason}
              onChange={(e) => setAdjustmentReason(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing}
            className="inline-flex items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-[13px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
          >
            {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
            <span>Preview Salary Slip</span>
          </button>

          <button
            type="button"
            onClick={handleFinalize}
            disabled={finalizing}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
          >
            {finalizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>{finalizing ? 'Finalizing...' : 'Finalize Salary Slip'}</span>
          </button>
        </div>

        {previewSnapshot ? (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3 text-[12.5px] text-[#1E40AF]">
            Preview ready for <strong>{previewSnapshot.monthLabel}</strong>: Approved Hours{' '}
            <strong>{previewSnapshot.attendance.approvedWorkingHours}h</strong> · Gross{' '}
            <strong>{fmtInr(previewSnapshot.summary.grossEarnings)}</strong> · Deductions{' '}
            <strong>{fmtInr(previewSnapshot.summary.totalDeductions)}</strong> · Net Payable{' '}
            <strong>{fmtInr(previewSnapshot.summary.netPayableSalary)}</strong>.
          </div>
        ) : null}
      </div>

      {/* Finalized Salary Slips List */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#1D4ED8]" />
          <h3 className="text-[15px] font-bold text-[#0F172A]">Finalized Salary Slips</h3>
        </div>

        {slips.length === 0 ? (
          <p className="text-[13px] text-[#64748B]">No finalized salary slips generated yet.</p>
        ) : (
          <div className="space-y-3">
            {slips.map((slip) => (
              <div
                key={slip.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-bold text-[#0F172A]">
                      {MONTHS[(slip.salaryMonth || 1) - 1]} {slip.salaryYear}
                    </span>
                    <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                      {slip.slipNumber}
                    </span>
                    <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                      {slip.paymentStatus}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#64748B]">
                    Net Payable: <strong className="text-[#047857]">{fmtInr(slip.netPayableSalary)}</strong> · Paid:{' '}
                    <strong className="text-[#0F172A]">{fmtInr(slip.amountPaid)}</strong> · Outstanding:{' '}
                    <strong className="text-[#B45309]">{fmtInr(slip.outstandingBalance)}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePreview({ id: slip.id, snapshot: slip.slipSnapshot })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === slip.id}
                    onClick={async () => {
                      setDownloadingId(slip.id);
                      try {
                        const monthName = MONTHS[(slip.salaryMonth || 1) - 1] || 'Month';
                        const code = slip.slipSnapshot?.employee?.employeeCode || 'EMPLOYEE';
                        await downloadAuthenticatedPdf(
                          `/api/admin/salary-slips/${slip.id}/pdf`,
                          `LCAPTECH_Salary_Slip_${code}_${monthName}_${slip.salaryYear}.pdf`
                        );
                      } catch (err: any) {
                        onNotify(err.message || 'Unable to download salary slip PDF.', true);
                      } finally {
                        setDownloadingId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                  >
                    {downloadingId === slip.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>{downloadingId === slip.id ? 'Downloading...' : 'Download PDF'}</span>
                  </button>
                  {slip.paymentStatus !== 'PAID' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPayModalSlip(slip);
                        setPayAmount(String(slip.outstandingBalance));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Record Payment</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      {payModalSlip ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#94A3B8]/45 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4"
          >
            <h4 className="text-[16px] font-bold text-[#0F172A]">
              Record Payment — {payModalSlip.slipNumber}
            </h4>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Amount Paid (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Payment Date</label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="IMPS">IMPS</option>
                <option value="UPI">UPI</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                Transaction / Cheque Reference
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UTR / Ref Number"
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModalSlip(null)}
                className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-[12.5px] font-semibold text-[#334155]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={recordingPay}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-60"
              >
                {recordingPay ? 'Saving...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <SalarySlipPreviewModal
        open={Boolean(activePreview)}
        snapshot={activePreview?.snapshot || null}
        pdfUrl={
          activePreview?.id ? `/api/admin/salary-slips/${activePreview.id}/pdf` : null
        }
        onClose={() => setActivePreview(null)}
      />
    </div>
  );
}
