export function formatPublishedDate(publishedAt: string): string {
  if (!publishedAt) return '';

  const lower = publishedAt.toLowerCase();

  // If it's a relative time like "10 Mins Ago", "5 Hours Ago", "Just Now"
  if (
    lower.includes('just now') ||
    lower.includes('min') ||
    lower.includes('mins') ||
    lower.includes('minute') ||
    lower.includes('hour') ||
    lower.includes('hours')
  ) {
    const hourMatch = lower.match(/(\d+)\s*hour/);
    if (hourMatch) {
      const hours = parseInt(hourMatch[1], 10);
      if (hours >= 24) {
        const date = new Date(Date.now() - hours * 3600 * 1000);
        return formatDateToFull(date);
      }
    }
    return publishedAt;
  }

  // If it's "1 Day Ago", "2 Days Ago", "Yesterday", etc.
  if (lower.includes('day') || lower.includes('yesterday') || lower.includes('week') || lower.includes('month')) {
    let daysAgo = 1;
    const dayMatch = lower.match(/(\d+)\s*day/);
    if (dayMatch) {
      daysAgo = parseInt(dayMatch[1], 10);
    } else if (lower.includes('yesterday')) {
      daysAgo = 1;
    } else if (lower.includes('week')) {
      daysAgo = 7;
    }
    const date = new Date(Date.now() - daysAgo * 24 * 3600 * 1000);
    return formatDateToFull(date);
  }

  // If it's an ISO date or parseable date string
  const parsed = new Date(publishedAt);
  if (!isNaN(parsed.getTime())) {
    const diffMs = Date.now() - parsed.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    if (diffHours >= 0 && diffHours < 24) {
      const hours = Math.floor(diffHours);
      if (hours < 1) {
        const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
        return `${mins} Mins Ago`;
      }
      return `${hours} Hours Ago`;
    }
    return formatDateToFull(parsed);
  }

  return publishedAt;
}

function formatDateToFull(date: Date): string {
  const months = [
    'August', 'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  // Note: Standard JS getMonth() returns 0 for Jan, 7 for August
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

  const parsed = new Date(publishedAt);
  if (!isNaN(parsed.getTime())) {
    return formatDateToFull(parsed);
  }

  const relative = formatPublishedDate(publishedAt);
  if (relative && !/ago|just now/i.test(relative)) {
    return relative;
  }

  return formatDateToFull(new Date());
}
