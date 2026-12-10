import { Download, Printer, X } from 'lucide-react';
import { getReceiptPdfUrl } from '../api/client';

interface ReceiptViewerModalProps {
  receipt: any;
  role: 'employee' | 'admin';
  onClose: () => void;
}

export function ReceiptViewerModal({ receipt, role, onClose }: ReceiptViewerModalProps) {
  if (!receipt) return null;
  const s = receipt.receiptSnapshot || {};
  const pdfDownloadUrl = getReceiptPdfUrl(role, receipt.id, false);
  const pdfInlineUrl = getReceiptPdfUrl(role, receipt.id, true);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Salary Payment Receipt
            </p>
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              {receipt.receiptNumber}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={pdfDownloadUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </a>
            <button
              type="button"
              onClick={() => window.open(pdfInlineUrl, '_blank', 'noopener,noreferrer')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt modal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-3">
            <div>
              <p className="font-heading font-bold text-[#0B1F3A]">LCAPTECH</p>
              <p className="text-xs text-[#475569]">
                Office No 237, The Capital, Hadapsar, Pune 411028
              </p>
            </div>
            <span className="rounded-full bg-emerald-100 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
              PAID — Recorded by Admin
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC]/60">
            <div>
              <p className="text-xs text-[#64748B]">Employee Name &amp; ID</p>
              <p className="font-semibold text-[#0F172A]">
                {s.employeeName} ({s.employeeCode})
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Salary Period</p>
              <p className="font-semibold text-[#0F172A]">{s.salaryPeriod}</p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Designation / Department</p>
              <p className="font-semibold text-[#0F172A]">
                {s.designation} · {s.department}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Bank Account</p>
              <p className="font-semibold text-[#0F172A]">
                {s.bankName} ({s.maskedBankAccount})
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0B1F3A] text-white text-xs">
                <tr>
                  <th className="px-4 py-2.5">Component</th>
                  <th className="px-4 py-2.5 text-right">Amount (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr>
                  <td className="px-4 py-2.5 text-[#475569]">
                    Approved Hours ({s.totalApprovedHours} hrs × ₹{s.hourlyRate}/hr)
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold">₹{s.grossSalary}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-[#475569]">Bonus</td>
                  <td className="px-4 py-2.5 text-right font-semibold">₹{s.bonus}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-[#475569]">Deductions</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-red-600">
                    - ₹{s.deductions}
                  </td>
                </tr>
                <tr className="bg-[#EFF6FF]">
                  <td className="px-4 py-3 font-bold text-[#1D4ED8]">Net Amount Paid</td>
                  <td className="px-4 py-3 text-right font-bold text-[#1D4ED8] text-base">
                    ₹{s.netSalary}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#64748B] rounded-xl border border-[#E2E8F0] p-4">
            <p>
              <strong className="text-[#0F172A]">Method:</strong> {s.paymentMethod}
            </p>
            <p>
              <strong className="text-[#0F172A]">UTR / Ref:</strong> {s.transactionReference}
            </p>
            <p>
              <strong className="text-[#0F172A]">Payment Date:</strong> {s.paymentDate}
            </p>
            <p>
              <strong className="text-[#0F172A]">Authorised By:</strong> {s.authorisedBy}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

