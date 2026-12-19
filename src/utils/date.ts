const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

function formatHoursAgo(hours: number): string {
  return hours === 1 ? '1 Hour Ago' : `${hours} Hours Ago`;
}

function formatDaysAgo(days: number): string {
  return days === 1 ? '1 day Ago' : `${days} days Ago`;
}

/** Hours, then days, then a full date once the story is a week old. */
function formatAge(diffMs: number, when: Date): string {
  if (diffMs < 0 || diffMs >= WEEK_MS) return formatDateToFull(when);

  if (diffMs < HOUR_MS) {
    const mins = Math.max(1, Math.floor(diffMs / (60 * 1000)));
    return mins === 1 ? '1 Min Ago' : `${mins} Mins Ago`;
  }

  if (diffMs < DAY_MS) {
    return formatHoursAgo(Math.floor(diffMs / HOUR_MS));
  }

  return formatDaysAgo(Math.floor(diffMs / DAY_MS));
}

function parseDateSafe(value: string): Date {
  const raw = String(value || '').trim();
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)
    ? raw.replace(' ', 'T')
    : raw;
  return new Date(normalized);
}

export function formatPublishedDate(publishedAt: string): string {
  if (!publishedAt) return '';

  const lower = publishedAt.toLowerCase();

  if (lower.includes('just now')) return 'Just Now';

  const hourMatch = lower.match(/(\d+)\s*hour/);
  if (hourMatch) {
    const hours = parseInt(hourMatch[1], 10);
    if (hours < 24) return formatHoursAgo(hours);
    return formatAge(hours * HOUR_MS, new Date(Date.now() - hours * HOUR_MS));
  }

  if (
    lower.includes('min') ||
    lower.includes('mins') ||
    lower.includes('minute')
  ) {
    return publishedAt;
  }

  if (
    lower.includes('day') ||
    lower.includes('yesterday') ||
    lower.includes('week') ||
    lower.includes('month')
  ) {
    let daysAgo = 1;
    const dayMatch = lower.match(/(\d+)\s*day/);
    if (dayMatch) daysAgo = parseInt(dayMatch[1], 10);
    else if (lower.includes('week')) {
      const weekMatch = lower.match(/(\d+)\s*week/);
      daysAgo = (weekMatch ? parseInt(weekMatch[1], 10) : 1) * 7;
    } else if (lower.includes('month')) {
      daysAgo = 31;
    }
    return formatAge(daysAgo * DAY_MS, new Date(Date.now() - daysAgo * DAY_MS));
  }

  const parsed = parseDateSafe(publishedAt);
  if (!isNaN(parsed.getTime())) {
    return formatAge(Date.now() - parsed.getTime(), parsed);
  }

  return publishedAt;
}

function formatDateToFull(date: Date): string {
  const realMonths = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthName = realMonths[date.getMonth()];
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${monthName} ${day}, ${year} ${hours}:${minutes}`;
}

/** Always returns e.g. "August 10, 2026 15:49" for article bylines. */
export function formatPublishedDateTime(publishedAt: string): string {
  if (!publishedAt) return '';

  const parsed = parseDateSafe(publishedAt);
  if (!isNaN(parsed.getTime())) {
    return formatDateToFull(parsed);
  }

  const relative = formatPublishedDate(publishedAt);
  if (relative && !/ago|just now/i.test(relative)) {
    return relative;
  }

  return formatDateToFull(new Date());
}

/** Compact age label for admin lists: 1hr, 6hrs, 2days, 7days, 1 week, 3 weeks, 1 month, 7 months, 1 year, 3 years. */
export function formatCompactPublishedAge(publishedAt: string): string {
  if (!publishedAt) return '';
  const parsed = parseDateSafe(publishedAt);
  if (isNaN(parsed.getTime())) return formatPublishedDate(publishedAt);

  const diffMs = Math.max(0, Date.now() - parsed.getTime());
  if (diffMs < 60 * 1000) return 'Just now';

  const mins = Math.floor(diffMs / (60 * 1000));
  if (mins < 60) return mins === 1 ? '1min' : `${mins}mins`;

  const hours = Math.floor(diffMs / HOUR_MS);
  if (hours < 24) return hours === 1 ? '1hr' : `${hours}hrs`;

  const days = Math.floor(diffMs / DAY_MS);
  if (days <= 7) return days === 1 ? '1day' : `${days}days`;

  if (days < 30) {
    const weeks = Math.max(1, Math.floor(days / 7));
    return weeks === 1 ? '1 week' : `${weeks} weeks`;
  }

  if (days < 365) {
    const months = Math.max(1, Math.floor(days / 30));
    return months === 1 ? '1 month' : `${months} months`;
  }

  const years = Math.max(1, Math.floor(days / 365));
  return years === 1 ? '1 year' : `${years} years`;
}
