import { ApiError } from './errors'

/**
 * Typed readers for the refusals of contract v4 §7.2 (spec 013, research R3): pages catch an `ApiError` and ask what it
 * means, instead of parsing messages.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** How many contents use a grapheme, sound or word whose delete was refused (409 `REFERENCED`), else `null`. */
export function referencedCountOf(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.code !== 'REFERENCED' || !isRecord(error.details)) return null
  const count = error.details['contentCount']
  return typeof count === 'number' && Number.isInteger(count) && count >= 0 ? count : null
}
