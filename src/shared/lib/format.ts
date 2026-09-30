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

/** `"2026-09-30T12:34:56Z"` → `"2026-09-30 12:34"` (the compact form used in tables). */
export function fmtShortTime(value: string | null | undefined): string {
  return (value ?? '').slice(0, 16).replace('T', ' ')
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
