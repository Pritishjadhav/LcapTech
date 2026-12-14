import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText, Loader2, Printer, RefreshCw } from 'lucide-react';
import { apiRequest, downloadAuthenticatedPdf, getSalarySlipPdfUrl } from '../api/client';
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

export function EmployeeSalarySlipsSection() {
  const [slips, setSlips] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadErr, setDownloadErr] = useState('');
  const [previewSlip, setPreviewSlip] = useState<{
    id: string;
    snapshot: SalarySlipSnapshotUI;
  } | null>(null);

  const loadSlips = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterMonth) qs.set('month', filterMonth);
      if (filterYear) qs.set('year', filterYear);
      const q = qs.toString();
      const res = await apiRequest<{ salarySlips: any[] }>(
        `/api/employee/salary-slips${q ? `?${q}` : ''}`
      );
      setSlips(res.salarySlips || []);
    } catch {
      setSlips([]);
    } finally {
      setLoading(false);
    }
  }, [filterMonth, filterYear]);

  useEffect(() => {
    void loadSlips();
  }, [loadSlips]);

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-[#0F172A]">Monthly Salary Slips</h3>
            <p className="text-[12px] text-[#64748B]">
              View, preview, print, and download your official finalized A4 PDF salary slips.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            aria-label="Filter by month"
            className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#0F172A]"
          >
            <option value="">All Months</option>
            {MONTHS.map((m, idx) => (
              <option key={m} value={String(idx + 1)}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            aria-label="Filter by year"
            className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#0F172A]"
          >
            <option value="">All Years</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadSlips()}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#1D4ED8]"
            aria-label="Refresh salary slips"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {downloadErr ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
          {downloadErr}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center py-8 text-[13px] text-[#64748B]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1D4ED8]" />
          Loading salary slips...
        </div>
      ) : slips.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#64748B]">
          No finalized salary slips found for the selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {slips.map((slip) => (
            <div
              key={slip.id}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-bold text-[#0F172A]">
                    {MONTHS[(slip.salaryMonth || 1) - 1]} {slip.salaryYear}
                  </span>
                  <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                    {slip.slipNumber}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      slip.paymentStatus === 'PAID'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : slip.paymentStatus === 'PARTIAL'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {slip.paymentStatus}
                  </span>
                </div>
                <p className="text-[12px] text-[#64748B]">
                  Period: {slip.periodStart} to {slip.periodEnd} · Approved Hours:{' '}
                  <strong className="text-[#0F172A]">{slip.approvedHours}h</strong>
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
                  <span className="text-[#475569]">
                    Gross: <strong className="text-[#0F172A]">{fmtInr(slip.grossEarnings)}</strong>
                  </span>
                  <span className="text-[#475569]">
                    Deductions: <strong className="text-[#0F172A]">{fmtInr(slip.totalDeductions)}</strong>
                  </span>
                  <span className="text-[#047857]">
                    Net Payable: <strong>{fmtInr(slip.netPayableSalary)}</strong>
                  </span>
                  <span className="text-[#B45309]">
                    Pending: <strong>{fmtInr(slip.outstandingBalance)}</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewSlip({ id: slip.id, snapshot: slip.slipSnapshot })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[12px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  disabled={downloadingId === slip.id}
                  onClick={async () => {
                    setDownloadingId(slip.id);
                    setDownloadErr('');
                    try {
                      const monthName = MONTHS[(slip.salaryMonth || 1) - 1] || 'Month';
                      const code = slip.slipSnapshot?.employee?.employeeCode || 'EMPLOYEE';
                      await downloadAuthenticatedPdf(
                        `/api/employee/salary-slips/${slip.id}/pdf`,
                        `LCAPTECH_Salary_Slip_${code}_${monthName}_${slip.salaryYear}.pdf`
                      );
                    } catch (err: any) {
                      setDownloadErr(err.message || 'Unable to download salary slip PDF.');
                    } finally {
                      setDownloadingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {downloadingId === slip.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {downloadingId === slip.id ? 'Downloading...' : 'Download Salary Slip PDF'}
                  </span>
                </button>
                <a
                  href={getSalarySlipPdfUrl('employee', slip.id, true)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[12px] font-semibold text-[#334155] hover:bg-[#F1F5F9]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      <SalarySlipPreviewModal
        open={Boolean(previewSlip)}
        snapshot={previewSlip?.snapshot || null}
        pdfUrl={previewSlip ? `/api/employee/salary-slips/${previewSlip.id}/pdf` : null}
        onClose={() => setPreviewSlip(null)}
      />
    </div>
  );
}
