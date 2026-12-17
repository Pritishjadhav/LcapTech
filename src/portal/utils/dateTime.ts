const IST_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/**
 * Formats an ISO timestamp or Date in strict 24-hour IST format:
 * DD/MM/YYYY, HH:mm:ss (midnight is normalized to 00:00:00, never AM/PM).
 */
export function formatDateTimeIST24(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '—';

  const parts = IST_FORMATTER.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  const hour = map.hour === '24' ? '00' : (map.hour || '00').padStart(2, '0');
  const day = (map.day || '01').padStart(2, '0');
  const month = (map.month || '01').padStart(2, '0');
  const year = map.year || '1970';
  const minute = (map.minute || '00').padStart(2, '0');
  const second = (map.second || '00').padStart(2, '0');

  return `${day}/${month}/${year}, ${hour}:${minute}:${second}`;
}
