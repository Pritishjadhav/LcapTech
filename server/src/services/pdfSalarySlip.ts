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
      margin: 30,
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

    const left = 30;
    const pageWidth = doc.page.width - 60; // 595.28 - 60 = 535.28

    // Top Accent Bar
    doc.rect(left, 22, pageWidth, 3.5).fill('#1D4ED8');

    // Header Left: LCAPTECH Logo + Company Info
    doc.roundedRect(left, 34, 24, 24, 5).fill('#1D4ED8');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(12).text('L', left + 8, 39.5);
    doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(17).text(snapshot.company.name, left + 31, 34);
    doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(7.5).text(snapshot.company.tagline, left + 31, 53);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(7.5)
      .text(snapshot.company.address, left, 64, { width: 300 })
      .text(`Email: ${snapshot.company.email}   |   Phone: ${snapshot.company.phone}`, left, 76);

    // Header Right: PAY SLIP FOR THE MONTH Box
    const rightBoxW = 205;
    const rightBoxX = left + pageWidth - rightBoxW;
    doc.roundedRect(rightBoxX, 32, rightBoxW, 52, 6).fillAndStroke('#EFF6FF', '#BFDBFE');
    doc
      .fillColor('#1D4ED8')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text('PAY SLIP FOR THE MONTH', rightBoxX + 10, 38, { width: rightBoxW - 20, align: 'right' });
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text(snapshot.monthLabel.toUpperCase(), rightBoxX + 10, 50, { width: rightBoxW - 20, align: 'right' });
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(7.5)
      .text(`Slip No: ${snapshot.slipNumber}`, rightBoxX + 10, 67, { width: rightBoxW - 20, align: 'right' });

    let y = 94;

    const drawSectionHeader = (title: string, x: number, w: number, topY: number) => {
      doc.rect(x, topY, w, 16).fillAndStroke('#EFF6FF', '#DBEAFE');
      doc.fillColor('#1E40AF').font('Helvetica-Bold').fontSize(8).text(title, x + 8, topY + 4.5, { width: w - 16 });
      return topY + 16;
    };

    const drawKeyValueRows = (
      rows: Array<[string, string]>,
      x: number,
      w: number,
      startY: number
    ) => {
      let curY = startY;
      const rowH = 14.5;
      for (let i = 0; i < rows.length; i++) {
        const [k, v] = rows[i];
        if (i % 2 === 1) {
          doc.rect(x, curY, w, rowH).fill('#F8FAFC');
        }
        doc.fillColor('#64748B').font('Helvetica').fontSize(7.5).text(k, x + 7, curY + 3.5, { width: w * 0.46 });
        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .text(v, x + w * 0.47, curY + 3.5, { width: w * 0.51, align: 'right' });
        curY += rowH;
      }
      doc.rect(x, startY, w, curY - startY).stroke('#E2E8F0');
      return curY;
    };

    // Row 1: Employee Information (Left) + Attendance Information (Right)
    const colGap = 10;
    const halfW = (pageWidth - colGap) / 2;

    const empRows: Array<[string, string]> = [
      ['Employee Name', snapshot.employee.fullName],
      ['Employee ID', snapshot.employee.employeeCode],
      ['Designation', snapshot.employee.designation],
      ['Department', snapshot.employee.department],
      ['Date of Joining', snapshot.employee.dateOfJoining],
      ['Mobile Number', snapshot.employee.mobileNumber],
      ['UAN Number', snapshot.employee.uanNumber],
      ['PF Number', snapshot.employee.pfNumber],
      ['PAN Number', snapshot.employee.panNumber],
      ['ESIC Number', snapshot.employee.esicNumber],
    ];

    const attRows: Array<[string, string]> = [
      ['Total Calendar Days', String(snapshot.attendance.totalCalendarDays)],
      ['Present Days', String(snapshot.attendance.presentDays)],
      ['Paid Holidays', String(snapshot.attendance.paidHolidays)],
      ['Weekly Offs', String(snapshot.attendance.weeklyOffs)],
      ['Absent Days', String(snapshot.attendance.absentDays)],
      ['Paid Leaves', String(snapshot.attendance.paidLeaves)],
      ['Unpaid Leaves', String(snapshot.attendance.unpaidLeaves)],
      ['Approved Working Hours', `${snapshot.attendance.approvedWorkingHours} hrs`],
      ['Overtime Hours', `${snapshot.attendance.overtimeHours} hrs`],
      [
        'Wages/Day & Hourly Rate',
        `${snapshot.attendance.wagesPerDay !== null ? fmtInr(snapshot.attendance.wagesPerDay) : 'N/A'} | ${fmtInr(snapshot.attendance.hourlySalaryRate)}/hr`,
      ],
    ];

    const empBodyY = drawSectionHeader('EMPLOYEE INFORMATION', left, halfW, y);
    const attBodyY = drawSectionHeader('ATTENDANCE & WORK HOURS', left + halfW + colGap, halfW, y);
    const empEndY = drawKeyValueRows(empRows, left, halfW, empBodyY);
    const attEndY = drawKeyValueRows(attRows, left + halfW + colGap, halfW, attBodyY);
    y = Math.max(empEndY, attEndY) + 10;

    // Row 2: Bank Information (Full Width compact 2-column grid)
    const bankBodyY = drawSectionHeader('BANK INFORMATION', left, pageWidth, y);
    const bankBoxH = 34;
    doc.rect(left, bankBodyY, pageWidth, bankBoxH).stroke('#E2E8F0');
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(7.5)
      .text('Account Holder:', left + 8, bankBodyY + 6)
      .text('Bank Name:', left + 200, bankBodyY + 6)
      .text('Account Number:', left + 380, bankBodyY + 6)
      .text('IFSC Code:', left + 8, bankBodyY + 20)
      .text('Branch Name:', left + 200, bankBodyY + 20);
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text(snapshot.bank.accountHolderName, left + 74, bankBodyY + 6, { width: 120 })
      .text(snapshot.bank.bankName, left + 250, bankBodyY + 6, { width: 122 })
      .text(snapshot.bank.accountNumber, left + 448, bankBodyY + 6, { width: 80 })
      .text(snapshot.bank.ifscCode, left + 56, bankBodyY + 20, { width: 130 })
      .text(snapshot.bank.branchName, left + 258, bankBodyY + 20, { width: 265 });
    y = bankBodyY + bankBoxH + 10;

    // Row 3: Earnings Table (Left) + Deductions Table (Right)
    const earnRows: Array<[string, string]> = [
      ['Basic + DA', fmtInr(snapshot.earnings.basicPlusDa)],
      ['House Rent Allowance (HRA)', fmtInr(snapshot.earnings.hra)],
      ['Washing Allowance', fmtInr(snapshot.earnings.washingAllowance)],
      [
        'Dearness Allowance (Separate)',
        snapshot.earnings.daIncludedInBasic ? 'Included in Basic+DA' : fmtInr(snapshot.earnings.separateDa),
      ],
      ['Overtime Amount', fmtInr(snapshot.earnings.overtimeAmount)],
      ['Miscellaneous Allowance', fmtInr(snapshot.earnings.miscAllowance)],
      ['Other Applicable Earnings', fmtInr(snapshot.earnings.otherEarnings)],
      ['Total Earnings (Gross)', fmtInr(snapshot.earnings.totalEarnings)],
      ['Less: Late Cutting', fmtInr(snapshot.earnings.lateCutting)],
      ['Adjusted Gross Earnings', fmtInr(snapshot.earnings.adjustedGrossEarnings)],
    ];

    const dedRows: Array<[string, string]> = [
      ['Provident Fund (PF)', fmtInr(snapshot.deductions.providentFund)],
      ['Professional Tax (PT)', fmtInr(snapshot.deductions.professionalTax)],
      ['ESIC Contribution', fmtInr(snapshot.deductions.esic)],
      ['MLWF Contribution', fmtInr(snapshot.deductions.mlwf)],
      ['Salary Advance Recovery', fmtInr(snapshot.deductions.salaryAdvanceRecovery)],
      ['Insurance Deduction', fmtInr(snapshot.deductions.insurance)],
      ['Other Deductions', fmtInr(snapshot.deductions.otherDeductions)],
      ['Total Deductions', fmtInr(snapshot.deductions.totalDeductions)],
    ];

    const earnBodyY = drawSectionHeader('EARNINGS', left, halfW, y);
    const dedBodyY = drawSectionHeader('DEDUCTIONS', left + halfW + colGap, halfW, y);
    const earnEndY = drawKeyValueRows(earnRows, left, halfW, earnBodyY);
    const dedEndY = drawKeyValueRows(dedRows, left + halfW + colGap, halfW, dedBodyY);
    y = Math.max(earnEndY, dedEndY) + 10;

    // Row 4: Advance Details (Left) + Payment Details (Right)
    const advRows: Array<[string, string]> = [
      ['Advance Amount', fmtInr(snapshot.advance.advanceAmount)],
      ['Recovered This Period', fmtInr(snapshot.advance.recoveredThisPeriod)],
      ['Remaining Advance Balance', fmtInr(snapshot.advance.remainingBalance)],
      ['Applicable Balance Date', snapshot.advance.applicableBalanceDate],
    ];
    const payRows: Array<[string, string]> = [
      ['Payment Status', snapshot.payment.paymentStatus],
      ['Payment Date', snapshot.payment.paymentDate || 'Pending'],
      ['Payment Method', snapshot.payment.paymentMethod || 'Pending'],
      ['Transaction / Cheque Ref', snapshot.payment.transactionReference || 'Pending'],
    ];

    const advBodyY = drawSectionHeader('ADVANCE DETAILS', left, halfW, y);
    const payBodyY = drawSectionHeader('PAYMENT DETAILS', left + halfW + colGap, halfW, y);
    const advEndY = drawKeyValueRows(advRows, left, halfW, advBodyY);
    const payEndY = drawKeyValueRows(payRows, left + halfW + colGap, halfW, payBodyY);
    y = Math.max(advEndY, payEndY) + 10;

    // Row 5: Final Salary Summary Banner
    doc.roundedRect(left, y, pageWidth, 68, 6).fillAndStroke('#EFF6FF', '#93C5FD');
    const sumCols = [
      ['Gross Earnings', fmtInr(snapshot.summary.grossEarnings)],
      ['Total Deductions', fmtInr(snapshot.summary.totalDeductions)],
      ['Net Payable Salary', fmtInr(snapshot.summary.netPayableSalary)],
      ['Amount Paid', fmtInr(snapshot.summary.amountPaid)],
      ['Outstanding Balance', fmtInr(snapshot.summary.outstandingBalance)],
    ];
    const sumColW = (pageWidth - 16) / sumCols.length;
    for (let i = 0; i < sumCols.length; i++) {
      const cx = left + 8 + i * sumColW;
      doc.fillColor('#1E40AF').font('Helvetica').fontSize(7).text(sumCols[i][0], cx, y + 8, { width: sumColW - 4 });
      doc
        .fillColor(i === 2 ? '#047857' : '#0F172A')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(sumCols[i][1], cx, y + 19, { width: sumColW - 4 });
    }

    doc
      .fillColor('#0B1F3A')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text(
        `Net Payable (In Words): ${amountToIndianWords(snapshot.summary.netPayableSalary)}`,
        left + 10,
        y + 42,
        { width: pageWidth - 20 }
      );
    y += 78;

    // Footer: Signatory + Notices
    doc.moveTo(left, y).lineTo(left + pageWidth, y).stroke('#CBD5E1');
    y += 8;
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text(`For ${snapshot.company.name}`, left, y)
      .text('Authorized Signatory', left + pageWidth - 150, y, { width: 150, align: 'right' });

    y += 14;
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(7)
      .text(
        `Generated on: ${snapshot.generatedAtISO.slice(0, 10)}   |   Period: ${snapshot.periodStart} to ${snapshot.periodEnd}`,
        left,
        y
      )
      .text(
        'Confidential: Intended solely for the named employee. This is a computer-generated salary slip and does not require a physical signature.',
        left,
        y + 10,
        { width: pageWidth }
      );

    doc.end();
  });
}
