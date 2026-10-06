/** Human-readable byte size, e.g. `1536` → `"1.5 KB"`. Matches the old admin page. */
export function fmtBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB'] as const
  let i = 0
  let n = bytes
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i += 1
  }
  return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i] ?? 'GB'}`
}

/** Locale date-time for an ISO string; `—` when absent, the raw value when unparseable. */
export function fmtTime(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString()
}

/**
 * The compact form used in tables, in local time like the rest of the CMS (spec 005, D-2): `"2026-10-06T04:41:00Z"`
 * → `"2026-10-06 12:41"` in UTC+8. Empty when absent; the raw value when unparseable. `timeZone` defaults to the
 * browser's.
 */
export function fmtShortTime(value: string | null | undefined, timeZone?: string): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`
}

/** The full local date and time with the time zone, for a tooltip; empty when absent or unparseable. */
export function fmtFullTime(value: string | null | undefined, timeZone?: string): string {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long', timeZone })
}

/** `0` → `"today"`, `1` → `"1 day ago"`, `n` → `"n days ago"`. */
export function relativeDays(days: number): string {
  if (days === 0) return 'today'
  if (days === 1) return '1 day ago'
  return `${days} days ago`
}

/** Shortens long identifiers for display: first 8 and last 6 characters. */
export function shortId(value: string | number | null | undefined): string {
  const v = String(value ?? '')
  return v.length > 18 ? `${v.slice(0, 8)}…${v.slice(-6)}` : v
}
