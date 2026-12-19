const NAIROBI = 'Africa/Nairobi';

export function nairobiDateISO(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: NAIROBI,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function addCalendarDays(iso: string, delta: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + delta));
  return next.toISOString().slice(0, 10);
}

export function mondayOfWeek(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const dow = utc.getUTCDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  return addCalendarDays(iso, offset);
}

export function dayKey(value: unknown): string {
  return String(value || '').slice(0, 10);
}

export type ViewDayRow = { day: string; views: number };

export function summarizeViewDays(dayRows: ViewDayRow[], now = new Date()) {
  const today = nairobiDateISO(now);
  const yesterday = addCalendarDays(today, -1);
  // Rolling last 7 calendar days (today plus the previous 6 days), never Monday–Sunday
  const weekStart = addCalendarDays(today, -6);
  const byDay = new Map(
    dayRows.map((row) => [dayKey(row.day), Number(row.views) || 0])
  );
  const thisWeek = dayRows
    .filter((row) => dayKey(row.day) >= weekStart && dayKey(row.day) <= today)
    .reduce((sum, row) => sum + (Number(row.views) || 0), 0);
  return {
    today: byDay.get(today) || 0,
    yesterday: byDay.get(yesterday) || 0,
    thisWeek,
    fromDay: weekStart,
  };
}
