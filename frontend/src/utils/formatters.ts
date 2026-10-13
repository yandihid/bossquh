// =============================================================================
// formatters.ts — Pure utility functions for display formatting
// =============================================================================

/**
 * Format a number as Indonesian Rupiah currency
 * @example formatIDR(15000000) → "Rp 15.000.000"
 */
export function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style:                 'currency',
    currency:              'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Format a number as compact IDR (for KPI cards)
 * @example formatIDRCompact(15000000) → "Rp 15 Jt"
 */
export function formatIDRCompact(value: number): string {
  if (value >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(1)} M`;
  }
  if (value >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1)} Jt`;
  }
  if (value >= 1_000) {
    return `Rp ${(value / 1_000).toFixed(0)} Rb`;
  }
  return formatIDR(value);
}

/**
 * Format an ISO 8601 date string to a human-readable date
 * @example formatDate("2026-07-01T00:00:00.000Z") → "1 Jul 2026"
 */
export function formatDate(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day:   'numeric',
      month: 'short',
      year:  'numeric',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

/**
 * Format a date as relative time
 * @example formatRelative("2026-07-01T00:00:00.000Z") → "13 hari lagi"
 */
export function formatRelative(isoString: string): string {
  const diff = new Date(isoString).getTime() - Date.now();
  const abs  = Math.abs(diff);
  const past = diff < 0;

  if (abs < 60_000)       return past ? 'Baru saja'       : 'Sebentar lagi';
  if (abs < 3_600_000)    return `${Math.floor(abs / 60_000)} menit${past ? ' lalu' : ' lagi'}`;
  if (abs < 86_400_000)   return `${Math.floor(abs / 3_600_000)} jam${past ? ' lalu' : ' lagi'}`;
  return `${Math.floor(abs / 86_400_000)} hari${past ? ' lalu' : ' lagi'}`;
}

/**
 * Format countdown duration to "Xd Xh Xm Xs" string
 */
export function formatCountdown(msRemaining: number): {
  days: number; hours: number; minutes: number; seconds: number; formatted: string;
} {
  if (msRemaining <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, formatted: 'Expired' };

  const totalSeconds = Math.floor(msRemaining / 1000);
  const days    = Math.floor(totalSeconds / 86400);
  const hours   = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (days > 0)    parts.push(`${days}h`);
  if (hours > 0)   parts.push(`${hours}j`);
  if (minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}d`);

  return { days, hours, minutes, seconds, formatted: parts.join(' ') };
}

/**
 * Truncate a string to maxLength with ellipsis
 */
export function truncate(str: string, maxLength = 40): string {
  if (str.length <= maxLength) return str;
  return `${str.slice(0, maxLength - 3)}...`;
}

/**
 * Capitalize first letter of each word
 */
export function titleCase(str: string): string {
  return str.replace(/\b\w/g, (c) => c.toUpperCase());
}
