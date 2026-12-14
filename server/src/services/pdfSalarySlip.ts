import PDFDocument from 'pdfkit';
import { amountToIndianWords } from '../utils/money.js';
import type { SalarySlipSnapshot } from './salarySlipService.js';

function fmtInr(val: number | null | undefined): string {
  const n = Number(val || 0);
  return `INR ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const MONTH_NAMES_FILE = [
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

export function buildSalarySlipFilename(snapshot: SalarySlipSnapshot): string {
  const safeCode = (snapshot.employee?.employeeCode || 'EMPLOYEE').replace(/[^A-Za-z0-9_-]/g, '-');
  const monthName = MONTH_NAMES_FILE[(snapshot.salaryMonth || 1) - 1] || 'Month';
  const year = snapshot.salaryYear || new Date().getFullYear();
  return `LCAPTECH_Salary_Slip_${safeCode}_${monthName}_${year}.pdf`;
}

export async function generateSalarySlipPdfBuffer(
  snapshot: SalarySlipSnapshot
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 28,
      bufferPages: true,
      info: {
        Title: `Salary Slip - ${snapshot.slipNumber}`,
        Author: snapshot.company.name,
        Subject: `Pay Slip for ${snapshot.monthLabel}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = 28;
    const pageWidth = doc.page.width - 56; // 595.28 - 56 = 539.28

    // Top Accent Bar
    doc.rect(left, 18, pageWidth, 3.5).fill('#1D4ED8');

    // Header Left: Official LCAPTECH Logo + Company Info
    doc.roundedRect(left, 28, 24, 24, 5).fill('#1D4ED8');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(12).text('L', left + 8, 33.5);
    doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(17).text(snapshot.company.name, left + 31, 28);
    doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(7.5).text(snapshot.company.tagline, left + 31, 47);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(7.2)
      .text(snapshot.company.address, left, 58, { width: 295 })
      .text(`Email: ${snapshot.company.email}   |   Phone: ${snapshot.company.phone}`, left, 70);

    // Header Right: PAY SLIP FOR THE MONTH + Slip No + Period + Payment Date
    const rightBoxW = 228;
    const rightBoxX = left + pageWidth - rightBoxW;
    doc.roundedRect(rightBoxX, 26, rightBoxW, 56, 6).fillAndStroke('#EFF6FF', '#BFDBFE');
    doc
      .fillColor('#1D4ED8')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`PAY SLIP FOR THE MONTH - ${snapshot.monthLabel.toUpperCase()}`, rightBoxX + 8, 32, {
        width: rightBoxW - 16,
        align: 'right',
      });
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text(`Slip No: ${snapshot.slipNumber}`, rightBoxX + 8, 45, {
        width: rightBoxW - 16,
        align: 'right',
      });
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(7)
      .text(`Period: ${snapshot.periodStart} to ${snapshot.periodEnd}`, rightBoxX + 8, 57, {
        width: rightBoxW - 16,
        align: 'right',
      })
      .text(`Payment Date: ${snapshot.payment.paymentDate || 'Pending'}`, rightBoxX + 8, 68, {
        width: rightBoxW - 16,
        align: 'right',
      });

    let y = 90;

    const drawSectionHeader = (title: string, x: number, w: number, topY: number) => {
      doc.rect(x, topY, w, 15).fillAndStroke('#EFF6FF', '#DBEAFE');
      doc
        .fillColor('#1E40AF')
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(title, x + 7, topY + 4, { width: w - 14 });
      return topY + 15;
    };

    const drawKeyValueRows = (
      rows: Array<[string, string]>,
      x: number,
      w: number,
      startY: number
    ) => {
      let curY = startY;
      const rowH = 13.5;
      for (let i = 0; i < rows.length; i++) {
        const [k, v] = rows[i];
        if (i % 2 === 1) {
          doc.rect(x, curY, w, rowH).fill('#F8FAFC');
        }
        doc
          .fillColor('#64748B')
          .font('Helvetica')
          .fontSize(7.2)
          .text(k, x + 6, curY + 3, { width: w * 0.48 });
        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(7.2)
          .text(v, x + w * 0.48, curY + 3, { width: w * 0.50, align: 'right' });
        curY += rowH;
      }
      doc.rect(x, startY, w, curY - startY).stroke('#E2E8F0');
      return curY;
    };

    const colGap = 10;
    const halfW = (pageWidth - colGap) / 2;

    // Row 1: Employee Information (Left) + Attendance & Working Details (Right)
    const empRows: Array<[string, string]> = [
      ['Employee Full Name', snapshot.employee.fullName],
      ['Employee ID', snapshot.employee.employeeCode],
      ['Designation', snapshot.employee.designation],
      ['Date of Joining', snapshot.employee.dateOfJoining],
      ['Mobile Number', snapshot.employee.mobileNumber],
      ['UAN Number', snapshot.employee.uanNumber],
      ['ESIC Number', snapshot.employee.esicNumber],
      ['PF Number', snapshot.employee.pfNumber],
      ['PAN Number', snapshot.employee.panNumber],
      [
        'Wages/Day & Hourly Rate',
        `${snapshot.attendance.wagesPerDay !== null ? fmtInr(snapshot.attendance.wagesPerDay) : 'N/A'} | ${fmtInr(snapshot.attendance.hourlySalaryRate)}/hr`,
      ],
    ];

    const approvedLeaveTotal = Number(
      (snapshot.attendance.paidLeaves + snapshot.attendance.unpaidLeaves).toFixed(2)
    );
    const attRows: Array<[string, string]> = [
      ['Total Days of Month', String(snapshot.attendance.totalCalendarDays)],
      ['Present Days', String(snapshot.attendance.presentDays)],
      ['Paid Holidays', String(snapshot.attendance.paidHolidays)],
      ['Weekly Off Days', String(snapshot.attendance.weeklyOffs)],
      ['Absent Days', String(snapshot.attendance.absentDays)],
      [
        'Approved Leave Days',
        `${approvedLeaveTotal} (${snapshot.attendance.paidLeaves}P / ${snapshot.attendance.unpaidLeaves}U)`,
      ],
      ['Total Working Hours', `${snapshot.attendance.totalSubmittedHours} hrs`],
      ['Admin Approved Hours', `${snapshot.attendance.approvedWorkingHours} hrs`],
      ['Overtime Hours (OT HRS)', `${snapshot.attendance.overtimeHours} hrs`],
      ['Advance Amount', fmtInr(snapshot.advance.advanceAmount)],
    ];

    const empBodyY = drawSectionHeader('EMPLOYEE INFORMATION', left, halfW, y);
    const attBodyY = drawSectionHeader('ATTENDANCE & WORKING DETAILS', left + halfW + colGap, halfW, y);
    const empEndY = drawKeyValueRows(empRows, left, halfW, empBodyY);
    const attEndY = drawKeyValueRows(attRows, left + halfW + colGap, halfW, attBodyY);
    y = Math.max(empEndY, attEndY) + 8;

    // Row 2: Bank & Transaction Information
    const bankBodyY = drawSectionHeader('BANK & PAYMENT REFERENCE INFORMATION', left, pageWidth, y);
    const bankBoxH = 32;
    doc.rect(left, bankBodyY, pageWidth, bankBoxH).stroke('#E2E8F0');
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(7.2)
      .text('Account Holder:', left + 7, bankBodyY + 5)
      .text('Bank Name:', left + 190, bankBodyY + 5)
      .text('Account No:', left + 365, bankBodyY + 5)
      .text('IFSC Code:', left + 7, bankBodyY + 18)
      .text('Branch:', left + 190, bankBodyY + 18)
      .text('Txn / Cheque No:', left + 365, bankBodyY + 18);
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(7.2)
      .text(snapshot.bank.accountHolderName, left + 72, bankBodyY + 5, { width: 112 })
      .text(snapshot.bank.bankName, left + 236, bankBodyY + 5, { width: 122 })
      .text(snapshot.bank.accountNumber, left + 416, bankBodyY + 5, { width: 115 })
      .text(snapshot.bank.ifscCode, left + 52, bankBodyY + 18, { width: 132 })
      .text(snapshot.bank.branchName, left + 225, bankBodyY + 18, { width: 132 })
      .text(snapshot.payment.transactionReference || 'Pending', left + 432, bankBodyY + 18, { width: 100 });
    y = bankBodyY + bankBoxH + 8;

    // Row 3: Earnings & Deductions Side by Side
    const earnRows: Array<[string, string]> = [
      ['Basic + DA', fmtInr(snapshot.earnings.basicPlusDa)],
      ['House Rent Allowance (HRA)', fmtInr(snapshot.earnings.hra)],
      ['Washing Allowance', fmtInr(snapshot.earnings.washingAllowance)],
      [
        'Dearness Allowance',
        snapshot.earnings.daIncludedInBasic ? 'Included in Basic+DA' : fmtInr(snapshot.earnings.separateDa),
      ],
      ['Overtime Amount', fmtInr(snapshot.earnings.overtimeAmount)],
      ['Miscellaneous Amount', fmtInr(snapshot.earnings.miscAllowance)],
      ['Other Allowances', fmtInr(snapshot.earnings.otherEarnings)],
      ['', ''],
      ['', ''],
      ['Total Gross Earnings', fmtInr(snapshot.earnings.totalEarnings)],
    ];

    const dedRows: Array<[string, string]> = [
      ['Provident Fund (PF)', fmtInr(snapshot.deductions.providentFund)],
      ['Professional Tax (PT)', fmtInr(snapshot.deductions.professionalTax)],
      ['ESIC / ESIS', fmtInr(snapshot.deductions.esic)],
      ['Maharashtra Labour Welfare Fund (MLWF)', fmtInr(snapshot.deductions.mlwf)],
      ['Advance Deduction', fmtInr(snapshot.deductions.salaryAdvanceRecovery)],
      ['Late Coming Deduction', fmtInr(snapshot.deductions.lateCutting)],
      ['Insurance', fmtInr(snapshot.deductions.insurance)],
      ['TDS', fmtInr(snapshot.deductions.tds ?? 0)],
      ['Other Deductions', fmtInr(snapshot.deductions.otherDeductions)],
      ['Total Deductions', fmtInr(snapshot.deductions.totalDeductions)],
    ];

    const earnBodyY = drawSectionHeader('EARNINGS', left, halfW, y);
    const dedBodyY = drawSectionHeader('DEDUCTIONS', left + halfW + colGap, halfW, y);
    const earnEndY = drawKeyValueRows(earnRows, left, halfW, earnBodyY);
    const dedEndY = drawKeyValueRows(dedRows, left + halfW + colGap, halfW, dedBodyY);
    y = Math.max(earnEndY, dedEndY) + 8;

    // Row 4: Advance Details (Left) + Payment Details (Right)
    const advRows: Array<[string, string]> = [
      ['Total Advance Amount', fmtInr(snapshot.advance.advanceAmount)],
      ['Advance Deducted', fmtInr(snapshot.advance.recoveredThisPeriod)],
      ['Remaining Advance Balance', fmtInr(snapshot.advance.remainingBalance)],
      ['Advance Balance As On Date', snapshot.advance.applicableBalanceDate],
    ];
    const payRows: Array<[string, string]> = [
      ['Payment Status', snapshot.payment.paymentStatus],
      ['Payment Date', snapshot.payment.paymentDate || 'Pending'],
      ['Payment Method', snapshot.payment.paymentMethod || 'Pending'],
      ['Payment Reference Number', snapshot.payment.transactionReference || 'Pending'],
    ];

    const advBodyY = drawSectionHeader('ADVANCE DETAILS', left, halfW, y);
    const payBodyY = drawSectionHeader('PAYMENT DETAILS', left + halfW + colGap, halfW, y);
    const advEndY = drawKeyValueRows(advRows, left, halfW, advBodyY);
    const payEndY = drawKeyValueRows(payRows, left + halfW + colGap, halfW, payBodyY);
    y = Math.max(advEndY, payEndY) + 8;

    // Row 5: Final Salary Summary
    doc.roundedRect(left, y, pageWidth, 66, 6).fillAndStroke('#EFF6FF', '#93C5FD');
    const sumCols = [
      ['Gross Salary', fmtInr(snapshot.summary.grossEarnings)],
      ['Total Deductions', fmtInr(snapshot.summary.totalDeductions)],
      ['Net Salary Payable', fmtInr(snapshot.summary.netPayableSalary)],
      ['Actual Payment Amount', fmtInr(snapshot.summary.amountPaid)],
      ['Remaining Salary Balance', fmtInr(snapshot.summary.outstandingBalance)],
    ];
    const sumColW = (pageWidth - 16) / sumCols.length;
    for (let i = 0; i < sumCols.length; i++) {
      const cx = left + 8 + i * sumColW;
      doc.fillColor('#1E40AF').font('Helvetica').fontSize(6.8).text(sumCols[i][0], cx, y + 7, { width: sumColW - 4 });
      doc
        .fillColor(i === 2 ? '#047857' : '#0F172A')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(sumCols[i][1], cx, y + 18, { width: sumColW - 4 });
    }

    const wordsBase =
      snapshot.summary.amountPaid > 0
        ? snapshot.summary.amountPaid
        : snapshot.summary.netPayableSalary;
    const wordsLabel =
      snapshot.summary.amountPaid > 0 ? 'Amount Paid in Words' : 'Net Salary Payable in Words';
    doc
      .fillColor('#0B1F3A')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`${wordsLabel}: ${amountToIndianWords(wordsBase)}`, left + 10, y + 40, {
        width: pageWidth - 20,
      });
    y += 74;

    // Footer: Signatory + Confidentiality Notice
    doc.moveTo(left, y).lineTo(left + pageWidth, y).stroke('#CBD5E1');
    y += 7;
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`For ${snapshot.company.name}`, left, y)
      .text('Authorized Signatory', left + pageWidth - 150, y, { width: 150, align: 'right' });

    y += 13;
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(6.8)
      .text(
        `Generated on: ${snapshot.generatedAtISO.slice(0, 10)}   |   Confidential: Intended solely for the named employee. Computer-generated salary slip.`,
        left,
        y,
        { width: pageWidth - 70 }
      );

    // Page numbering on every page
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(6.8)
        .text(`Page ${i + 1} of ${range.count}`, left + pageWidth - 65, doc.page.height - 22, {
          width: 65,
          align: 'right',
        });
    }

    doc.end();
  });
}
