import { useState } from 'react';
import { Download, Loader2, Printer, X } from 'lucide-react';
import { downloadAuthenticatedPdf } from '../api/client';

export interface SalarySlipSnapshotUI {
  slipNumber: string;
  salaryMonth: number;
  salaryYear: number;
  monthLabel: string;
  periodStart: string;
  periodEnd: string;
  company: {
    name: string;
    tagline: string;
    address: string;
    email: string;
    phone: string;
  };
  employee: {
    employeeCode: string;
    fullName: string;
    designation: string;
    department: string;
    employmentType: string;
    dateOfJoining: string;
    mobileNumber: string;
    uanNumber: string;
    pfNumber: string;
    panNumber: string;
    esicNumber: string;
  };
  attendance: {
    totalCalendarDays: number;
    presentDays: number;
    paidHolidays: number;
    weeklyOffs: number;
    absentDays: number;
    paidLeaves: number;
    unpaidLeaves: number;
    totalSubmittedHours: number;
    approvedWorkingHours: number;
    overtimeHours: number;
    wagesPerDay: number | null;
    hourlySalaryRate: number;
  };
  bank: {
    accountHolderName: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    branchName: string;
  };
  earnings: {
    basicPlusDa: number;
    hra: number;
    washingAllowance: number;
    separateDa: number;
    daIncludedInBasic: boolean;
    overtimeAmount: number;
    miscAllowance: number;
    otherEarnings: number;
    totalEarnings: number;
    lateCutting: number;
    adjustedGrossEarnings: number;
  };
  deductions: {
    providentFund: number;
    professionalTax: number;
    esic: number;
    mlwf: number;
    salaryAdvanceRecovery: number;
    lateCutting?: number;
    insurance: number;
    tds?: number;
    otherDeductions: number;
    totalDeductions: number;
  };
  advance: {
    advanceAmount: number;
    recoveredThisPeriod: number;
    remainingBalance: number;
    applicableBalanceDate: string;
  };
  summary: {
    grossEarnings: number;
    totalDeductions: number;
    netPayableSalary: number;
    amountPaid: number;
    outstandingBalance: number;
  };
  payment: {
    paymentDate: string | null;
    paymentMethod: string | null;
    transactionReference: string | null;
    paymentStatus: string;
  };
  generatedAtISO: string;
}

function fmtInr(v: number | null | undefined): string {
  return `₹${Number(v || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function SalarySlipPreviewModal({
  open,
  snapshot,
  pdfUrl,
  onClose,
}: {
  open: boolean;
  snapshot: SalarySlipSnapshotUI | null;
  pdfUrl?: string | null;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadErr, setDownloadErr] = useState('');

  if (!open || !snapshot) return null;

  const handleDownload = async () => {
    if (!pdfUrl || downloading) return;
    setDownloading(true);
    setDownloadErr('');
    try {
      const monthName = snapshot.monthLabel?.split(' ')[0] || String(snapshot.salaryMonth);
      const fallback = `LCAPTECH_Salary_Slip_${snapshot.employee.employeeCode}_${monthName}_${snapshot.salaryYear}.pdf`;
      await downloadAuthenticatedPdf(pdfUrl, fallback);
    } catch (err: any) {
      setDownloadErr(err.message || 'Unable to download salary slip PDF.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#94A3B8]/45 backdrop-blur-[2px] p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Salary Slip ${snapshot.slipNumber}`}
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-6 print:hidden">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-bold text-[#0F172A]">
              Pay Slip — {snapshot.monthLabel}
            </h3>
            <p className="text-[12px] text-[#64748B]">Slip No: {snapshot.slipNumber}</p>
          </div>
          <div className="flex items-center gap-2">
            {pdfUrl ? (
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>{downloading ? 'Preparing PDF...' : 'Download Salary Slip PDF'}</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                if (pdfUrl) {
                  window.open(`${pdfUrl}?inline=true`, '_blank', 'noopener,noreferrer');
                } else {
                  window.print();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#334155] hover:bg-[#F1F5F9]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close salary slip preview"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable A4 Preview Body */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-4 bg-white">
          {downloadErr ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
              {downloadErr}
            </div>
          ) : null}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#1D4ED8] pb-4">
            <div>
              <p className="text-[18px] font-extrabold text-[#0B1F3A]">{snapshot.company.name}</p>
              <p className="text-[10.5px] font-bold tracking-wider text-[#1D4ED8]">
                {snapshot.company.tagline}
              </p>
              <p className="mt-1 text-[11.5px] text-[#64748B]">{snapshot.company.address}</p>
              <p className="text-[11.5px] text-[#64748B]">
                {snapshot.company.email} · {snapshot.company.phone}
              </p>
            </div>
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-right">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Pay Slip For The Month
              </p>
              <p className="text-[15px] font-bold text-[#0F172A]">{snapshot.monthLabel}</p>
              <p className="text-[11px] text-[#475569]">Slip No: {snapshot.slipNumber}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="bg-[#EFF6FF] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
                Employee Information
              </div>
              <div className="divide-y divide-[#F1F5F9] text-[12px]">
                {[
                  ['Employee Name', snapshot.employee.fullName],
                  ['Employee ID', snapshot.employee.employeeCode],
                  ['Designation', snapshot.employee.designation],
                  ['Department', snapshot.employee.department],
                  ['Date of Joining', snapshot.employee.dateOfJoining],
                  ['Mobile', snapshot.employee.mobileNumber],
                  ['UAN', snapshot.employee.uanNumber],
                  ['PF Number', snapshot.employee.pfNumber],
                  ['PAN', snapshot.employee.panNumber],
                  ['ESIC Number', snapshot.employee.esicNumber],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 px-3 py-1.5">
                    <span className="text-[#64748B]">{k}</span>
                    <span className="font-semibold text-[#0F172A] text-right">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="bg-[#EFF6FF] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
                Attendance &amp; Work Hours
              </div>
              <div className="divide-y divide-[#F1F5F9] text-[12px]">
                {[
                  ['Total Calendar Days', String(snapshot.attendance.totalCalendarDays)],
                  ['Present Days', String(snapshot.attendance.presentDays)],
                  ['Paid Holidays', String(snapshot.attendance.paidHolidays)],
                  ['Weekly Offs', String(snapshot.attendance.weeklyOffs)],
                  ['Absent Days', String(snapshot.attendance.absentDays)],
                  ['Paid / Unpaid Leaves', `${snapshot.attendance.paidLeaves} / ${snapshot.attendance.unpaidLeaves}`],
                  ['Approved Hours', `${snapshot.attendance.approvedWorkingHours} hrs`],
                  ['Overtime Hours', `${snapshot.attendance.overtimeHours} hrs`],
                  ['Hourly Salary Rate', `${fmtInr(snapshot.attendance.hourlySalaryRate)}/hr`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 px-3 py-1.5">
                    <span className="text-[#64748B]">{k}</span>
                    <span className="font-semibold text-[#0F172A] text-right">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
            <div className="bg-[#EFF6FF] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
              Bank Information
            </div>
            <div className="grid grid-cols-1 gap-2 p-3 text-[12px] sm:grid-cols-3">
              <div>
                <span className="text-[#64748B]">Holder: </span>
                <span className="font-semibold text-[#0F172A]">{snapshot.bank.accountHolderName}</span>
              </div>
              <div>
                <span className="text-[#64748B]">Bank: </span>
                <span className="font-semibold text-[#0F172A]">{snapshot.bank.bankName}</span>
              </div>
              <div>
                <span className="text-[#64748B]">Account: </span>
                <span className="font-semibold text-[#0F172A]">{snapshot.bank.accountNumber}</span>
              </div>
              <div>
                <span className="text-[#64748B]">IFSC: </span>
                <span className="font-semibold text-[#0F172A]">{snapshot.bank.ifscCode}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#64748B]">Branch: </span>
                <span className="font-semibold text-[#0F172A]">{snapshot.bank.branchName}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="bg-[#EFF6FF] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
                Earnings
              </div>
              <div className="divide-y divide-[#F1F5F9] text-[12px]">
                {[
                  ['Basic + DA', fmtInr(snapshot.earnings.basicPlusDa)],
                  ['HRA', fmtInr(snapshot.earnings.hra)],
                  ['Washing Allowance', fmtInr(snapshot.earnings.washingAllowance)],
                  [
                    'Separate DA',
                    snapshot.earnings.daIncludedInBasic
                      ? 'Included in Basic+DA'
                      : fmtInr(snapshot.earnings.separateDa),
                  ],
                  ['Overtime Amount', fmtInr(snapshot.earnings.overtimeAmount)],
                  ['Misc Allowance', fmtInr(snapshot.earnings.miscAllowance)],
                  ['Other Earnings', fmtInr(snapshot.earnings.otherEarnings)],
                  ['Total Gross Earnings', fmtInr(snapshot.earnings.totalEarnings)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 px-3 py-1.5">
                    <span className="text-[#64748B]">{k}</span>
                    <span className="font-semibold text-[#0F172A]">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="bg-[#EFF6FF] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
                Deductions
              </div>
              <div className="divide-y divide-[#F1F5F9] text-[12px]">
                {[
                  ['Provident Fund (PF)', fmtInr(snapshot.deductions.providentFund)],
                  ['Professional Tax', fmtInr(snapshot.deductions.professionalTax)],
                  ['ESIC Contribution', fmtInr(snapshot.deductions.esic)],
                  ['MLWF Contribution', fmtInr(snapshot.deductions.mlwf)],
                  ['Salary Advance Recovery', fmtInr(snapshot.deductions.salaryAdvanceRecovery)],
                  ['Late Coming Deduction', fmtInr(snapshot.deductions.lateCutting ?? snapshot.earnings.lateCutting)],
                  ['Insurance Deduction', fmtInr(snapshot.deductions.insurance)],
                  ['TDS', fmtInr(snapshot.deductions.tds ?? 0)],
                  ['Other Deductions', fmtInr(snapshot.deductions.otherDeductions)],
                  ['Total Deductions', fmtInr(snapshot.deductions.totalDeductions)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 px-3 py-1.5">
                    <span className="text-[#64748B]">{k}</span>
                    <span className="font-semibold text-[#0F172A]">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 sm:grid-cols-5">
            <div>
              <p className="text-[11px] text-[#1E40AF]">Gross Earnings</p>
              <p className="text-[14px] font-bold text-[#0F172A]">{fmtInr(snapshot.summary.grossEarnings)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#1E40AF]">Total Deductions</p>
              <p className="text-[14px] font-bold text-[#0F172A]">{fmtInr(snapshot.summary.totalDeductions)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#1E40AF]">Net Payable</p>
              <p className="text-[15px] font-extrabold text-[#047857]">{fmtInr(snapshot.summary.netPayableSalary)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#1E40AF]">Amount Paid</p>
              <p className="text-[14px] font-bold text-[#0F172A]">{fmtInr(snapshot.summary.amountPaid)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#1E40AF]">Outstanding</p>
              <p className="text-[14px] font-bold text-[#B45309]">{fmtInr(snapshot.summary.outstandingBalance)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
