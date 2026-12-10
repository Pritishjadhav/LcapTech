const KOLKATA_TZ = 'Asia/Kolkata';

/**
 * Returns today's calendar date string (YYYY-MM-DD) in Asia/Kolkata.
 */
export function getTodayKolkataISO(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Parses a strict YYYY-MM-DD date into a UTC midnight Date object suitable for PostgreSQL @db.Date.
 */
export function parseDateISO(dateStr: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD.');
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new Error('Invalid calendar date.');
  }
  return dt;
}

export function formatDateISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isFutureKolkataDate(dateStr: string, now = new Date()): boolean {
  const today = getTodayKolkataISO(now);
  return dateStr > today;
}

export function getMonthBoundsKolkata(year?: number, month?: number): { start: Date; end: Date } {
  const todayParts = getTodayKolkataISO().split('-').map(Number);
  const y = year ?? todayParts[0];
  const m = month ?? todayParts[1];
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0));
  return { start, end };
}

export function getRangeByPreset(
  preset: 'today' | 'yesterday' | 'week' | 'month' | 'prev_month'
): { start: Date; end: Date } {
  const todayISO = getTodayKolkataISO();
  const today = parseDateISO(todayISO);

  if (preset === 'today') {
    return { start: today, end: today };
  }

  if (preset === 'yesterday') {
    const yesterday = new Date(today.getTime() - 86400000);
    return { start: yesterday, end: yesterday };
  }

  if (preset === 'week') {
    const dayOfWeek = today.getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const start = new Date(today.getTime() - diffToMonday * 86400000);
    return { start, end: today };
  }

  if (preset === 'prev_month') {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth(); // 0-indexed current month
    const prevY = m === 0 ? y - 1 : y;
    const prevM = m === 0 ? 12 : m;
    return getMonthBoundsKolkata(prevY, prevM);
  }

  return getMonthBoundsKolkata(today.getUTCFullYear(), today.getUTCMonth() + 1);
}

export function resolveDateRange(params: {
  period?: string;
  from?: string;
  to?: string;
  month?: string;
}): { start: Date; end: Date } {
  const { period, from, to, month } = params;
  if (from && to) {
    return { start: parseDateISO(from), end: parseDateISO(to) };
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split('-').map(Number);
    return getMonthBoundsKolkata(y, m);
  }
  if (period === 'all') {
    return { start: new Date(Date.UTC(2020, 0, 1)), end: parseDateISO(getTodayKolkataISO()) };
  }
  if (period === 'last_3_months') {
    const today = parseDateISO(getTodayKolkataISO());
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth(); // 0-indexed
    const start = new Date(Date.UTC(y, m - 2, 1));
    const end = new Date(Date.UTC(y, m + 1, 0));
    return { start, end };
  }
  if (period === 'fy') {
    const today = parseDateISO(getTodayKolkataISO());
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth(); // 0=Jan..3=Apr
    const fyStartYear = m >= 3 ? y : y - 1;
    return {
      start: new Date(Date.UTC(fyStartYear, 3, 1)),
      end: new Date(Date.UTC(fyStartYear + 1, 2, 31)),
    };
  }
  if (
    period === 'today' ||
    period === 'yesterday' ||
    period === 'week' ||
    period === 'month' ||
    period === 'prev_month'
  ) {
    return getRangeByPreset(period);
  }
  return getMonthBoundsKolkata();
}

