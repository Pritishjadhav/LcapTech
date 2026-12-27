import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { amountToIndianWords } from '../utils/money.js';

export interface ReceiptSnapshotData {
  receiptNumber: string;
  verificationToken: string;
  paymentDate: string;
  salaryPeriod: string;
  employeeCode: string;
  employeeName: string;
  designation: string;
  department: string;
  reportingManagerName: string;
  maskedBankAccount: string;
  bankName: string;
  totalApprovedHours: string;
  hourlyRate: string;
  grossSalary: string;
  bonus: string;
  deductions: string;
  netSalary: string;
  paymentMethod: string;
  transactionReference: string;
  remarks: string;
  authorisedBy: string;
  generatedAtISO: string;
}

const RECEIPTS_DIR = path.resolve(process.cwd(), 'generated-receipts');

function ensureReceiptsDir() {
  if (!fs.existsSync(RECEIPTS_DIR)) {
    fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
  }
}

function fmtInrPlain(numStr: string): string {
  const n = Number(numStr || 0);
  return `INR ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function generateSalaryReceiptPDFBuffer(
  snapshot: ReceiptSnapshotData
): Promise<Buffer> {
  const qrPayload = JSON.stringify({
    receiptNumber: snapshot.receiptNumber,
    token: snapshot.verificationToken,
    employeeCode: snapshot.employeeCode,
    netSalary: snapshot.netSalary,
    paymentDate: snapshot.paymentDate,
  });
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 110,
    margin: 1,
    color: { dark: '#0B1F3A', light: '#FFFFFF' },
  });
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
      info: {
        Title: `Salary Payment Receipt - ${snapshot.receiptNumber}`,
        Author: 'LCAPTECH',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - 88; // 595.28 - 88 = 507.28

    // Top Accent Bar
    doc.rect(44, 34, pageWidth, 4).fill('#1D4ED8');

    // Header Left: Vector Brand Emblem + Branding + Address
    doc.roundedRect(44, 52, 26, 26, 6).fill('#1D4ED8');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(13).text('L', 52, 58);
    doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(20).text('LCAPTECH', 78, 52);
    doc
      .fillColor('#1D4ED8')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('LOW-CODE. REAL IMPACT.', 78, 76);

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        'Office No 237, The Capital, Pune Solapur Road, Hadapsar, Pune 411028',
        44,
        92,
        { width: 290 }
      )
      .text('Email: info@lcaptech.com   |   Phone: +91 7507774878', 44, 114);

    // Header Right: Receipt Badge
    doc
      .roundedRect(365, 50, pageWidth - 321, 56, 6)
      .fillAndStroke('#EFF6FF', '#BFDBFE');
    doc
      .fillColor('#1D4ED8')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text('SALARY PAYMENT RECEIPT', 377, 60, { width: pageWidth - 345, align: 'right' });
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(snapshot.receiptNumber, 377, 77, { width: pageWidth - 345, align: 'right' });
    doc
      .fillColor('#047857')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('PAID — RECORDED BY ADMIN', 377, 91, { width: pageWidth - 345, align: 'right' });

    doc.moveTo(44, 134).lineTo(44 + pageWidth, 134).strokeColor('#E2E8F0').lineWidth(1).stroke();

    // Metadata & Employee Grid
    let y = 148;
    doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(9).text('RECEIPT SUMMARY', 44, y);
    doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(9).text('EMPLOYEE DETAILS', 300, y);

    y += 16;
    const drawPair = (x: number, rowY: number, label: string, value: string) => {
      doc.fillColor('#64748B').font('Helvetica').fontSize(8.5).text(label, x, rowY, { width: 105 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5).text(value, x + 108, rowY, { width: 140 });
    };

    drawPair(44, y, 'Receipt Number:', snapshot.receiptNumber);
    drawPair(300, y, 'Employee ID:', snapshot.employeeCode);
    y += 16;
    drawPair(44, y, 'Payment Date:', snapshot.paymentDate);
    drawPair(300, y, 'Employee Name:', snapshot.employeeName);
    y += 16;
    drawPair(44, y, 'Salary Period:', snapshot.salaryPeriod);
    drawPair(300, y, 'Designation:', snapshot.designation || 'N/A');
    y += 16;
    drawPair(44, y, 'Payment Status:', 'PAID — Recorded by Admin');
    drawPair(300, y, 'Department:', snapshot.department || 'N/A');
    y += 16;
    drawPair(44, y, 'Generated At:', snapshot.generatedAtISO.slice(0, 10));
    drawPair(300, y, 'Reporting Manager:', snapshot.reportingManagerName || 'Assigned by Admin');
    y += 16;
    drawPair(44, y, 'Verification Token:', `${snapshot.verificationToken.slice(0, 12)}...`);
    drawPair(300, y, 'Bank Account:', `${snapshot.bankName} (${snapshot.maskedBankAccount})`);

    // Financial Breakdown Table
    y += 34;
    doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(9).text('SALARY BREAKDOWN', 44, y);
    y += 14;

    doc.rect(44, y, pageWidth, 24).fill('#0B1F3A');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9);
    doc.text('Component', 56, y + 7);
    doc.text('Calculation Basis', 250, y + 7);
    doc.text('Amount', 420, y + 7, { width: 120, align: 'right' });

    const tableRows: Array<[string, string, string, boolean?]> = [
      [
        'Approved Work Hours Earnings',
        `${snapshot.totalApprovedHours} hrs x ${fmtInrPlain(snapshot.hourlyRate)} / hr`,
        fmtInrPlain(snapshot.grossSalary),
      ],
      ['Gross Salary', 'Total Approved Unpaid Hours Pay', fmtInrPlain(snapshot.grossSalary)],
      ['Bonus / Incentives', 'Additional Payout', fmtInrPlain(snapshot.bonus)],
      ['Deductions', 'Applicable Adjustments', `- ${fmtInrPlain(snapshot.deductions)}`],
      ['Net Amount Paid', 'External Settlement Confirmed', fmtInrPlain(snapshot.netSalary), true],
    ];

    y += 24;
    for (const [comp, basis, amt, isTotal] of tableRows) {
      const rowH = isTotal ? 28 : 24;
      if (isTotal) {
        doc.rect(44, y, pageWidth, rowH).fillAndStroke('#EFF6FF', '#BFDBFE');
        doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(9.5);
      } else {
        doc.rect(44, y, pageWidth, rowH).fillAndStroke('#FFFFFF', '#E2E8F0');
        doc.fillColor('#0F172A').font('Helvetica').fontSize(9);
      }
      doc.text(comp, 56, y + 7, { width: 185 });
      doc.fillColor(isTotal ? '#1E40AF' : '#64748B').text(basis, 250, y + 7, { width: 165 });
      doc
        .fillColor(isTotal ? '#1D4ED8' : '#0F172A')
        .font(isTotal ? 'Helvetica-Bold' : 'Helvetica-Bold')
        .text(amt, 420, y + 7, { width: 120, align: 'right' });
      y += rowH;
    }

    // Amount in Words
    y += 14;
    doc.roundedRect(44, y, pageWidth, 34, 5).fillAndStroke('#F8FAFC', '#E2E8F0');
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('NET AMOUNT IN WORDS', 56, y + 6);
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(amountToIndianWords(snapshot.netSalary), 56, y + 18, { width: pageWidth - 24 });

    // External Transaction Info
    y += 50;
    doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(9).text('TRANSACTION INFORMATION', 44, y);
    y += 14;
    doc.roundedRect(44, y, pageWidth, 64, 6).fillAndStroke('#FFFFFF', '#E2E8F0');
    drawPair(56, y + 10, 'Payment Method:', snapshot.paymentMethod.replace(/_/g, ' '));
    drawPair(306, y + 10, 'Reference / UTR:', snapshot.transactionReference);
    drawPair(56, y + 28, 'Payment Date:', snapshot.paymentDate);
    drawPair(306, y + 28, 'Authorised By:', snapshot.authorisedBy);
    doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(`Remarks: ${snapshot.remarks || 'None'}`, 56, y + 46, {
      width: pageWidth - 24,
    });

    // Footer + Verification QR Code
    y += 86;
    doc.moveTo(44, y).lineTo(44 + pageWidth, y).strokeColor('#E2E8F0').lineWidth(1).stroke();
    y += 12;

    doc.image(qrBuffer, 44, y, { width: 72, height: 72 });
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(`Authorised By: ${snapshot.authorisedBy}`, 128, y + 4);
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8)
      .text(
        'This is a computer-generated salary payment receipt recorded after external payout confirmation by an authorised LCAPTECH administrator. Salary disbursement occurs externally via banking channels.',
        128,
        y + 20,
        { width: pageWidth - 96 }
      )
      .text(
        'CONFIDENTIALITY NOTICE: Contains privileged payroll information intended solely for the named employee and authorised personnel.',
        128,
        y + 48,
        { width: pageWidth - 96 }
      );

    doc.end();
  });
}

export async function generateSalaryReceiptPDF(
  snapshot: ReceiptSnapshotData
): Promise<string> {
  const safeFile = `${snapshot.receiptNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  if (process.env.CLOUDFLARE_WORKER === 'true') {
    return `memory://${safeFile}`;
  }
  ensureReceiptsDir();
  const filePath = path.join(RECEIPTS_DIR, safeFile);
  const buffer = await generateSalaryReceiptPDFBuffer(snapshot);
  await fs.promises.writeFile(filePath, buffer);
  return filePath;
}

