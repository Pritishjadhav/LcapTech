import { Prisma } from '@prisma/client';

/**
 * Converts a Decimal / numeric string / number cleanly into integer paise (100ths)
 * to eliminate IEEE 754 floating-point drift in payroll arithmetic.
 */
export function toPaise(val: Prisma.Decimal | string | number): bigint {
  const str = typeof val === 'object' && 'toFixed' in val ? val.toFixed(2) : Number(val).toFixed(2);
  const negative = str.startsWith('-');
  const unsigned = negative ? str.slice(1) : str;
  const [rupees, paise = '00'] = unsigned.split('.');
  const raw = BigInt(rupees) * 100n + BigInt(paise.padEnd(2, '0').slice(0, 2));
  return negative ? -raw : raw;
}

export function fromPaise(paise: bigint): Prisma.Decimal {
  const negative = paise < 0n;
  const abs = negative ? -paise : paise;
  const rupees = abs / 100n;
  const cents = String(abs % 100n).padStart(2, '0');
  return new Prisma.Decimal(`${negative ? '-' : ''}${rupees}.${cents}`);
}

/**
 * Exact fixed-point calculation: round((hours_in_hundredths * rate_in_paise) / 100)
 */
export function multiplyHoursAndRate(
  hours: Prisma.Decimal | string | number,
  rate: Prisma.Decimal | string | number
): Prisma.Decimal {
  const hoursHundredths = toPaise(hours); // 8.25 -> 825n
  const ratePaise = toPaise(rate); // 250.00 -> 25000n
  const product = hoursHundredths * ratePaise;
  // Round half-up cleanly to nearest paise
  const roundedPaise = (product + 50n) / 100n;
  return fromPaise(roundedPaise);
}

export function sumDecimals(values: Array<Prisma.Decimal | string | number>): Prisma.Decimal {
  let total = 0n;
  for (const val of values) {
    total += toPaise(val);
  }
  return fromPaise(total);
}

export function formatINR(val: Prisma.Decimal | string | number): string {
  const num = Number(val);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const hundred = Math.floor((num % 1000) / 100);
  const rest = num % 100;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));

  return parts.join(' ');
}

export function amountToIndianWords(amount: Prisma.Decimal | string | number): string {
  const paiseTotal = Number(toPaise(amount));
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;

  const rupeeText = `${integerToIndianWords(rupees)} Rupees`;
  if (paise > 0) {
    return `${rupeeText} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${rupeeText} Only`;
}

