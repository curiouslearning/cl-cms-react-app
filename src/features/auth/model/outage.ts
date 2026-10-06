import { ApiError, errorMessage, NetworkError } from '@/shared/api'

/** Why the session check failed, as far as the person needs to know (spec 005, US4). */
export type OutageReason = 'no-answer' | 'not-responding' | 'rate-limited' | 'refused' | 'server-error' | 'unexpected'

/**
 * The heading of the screen for each reason (T013). It only says the server couldn't be reached when that is true:
 * a busy (429) or refusing (403) server did answer.
 */
export const OUTAGE_HEADING: Readonly<Record<OutageReason, string>> = {
  'no-answer': "Can't reach the CMS server",
  'not-responding': "Can't reach the CMS server",
  'rate-limited': 'The CMS server is busy',
  refused: "The CMS can't check your session",
  'server-error': "The CMS can't check your session",
  unexpected: "The CMS can't check your session",
}

/**
 * The plain-language sentence for each reason, under its heading; the technical detail goes in the small print. It is
 * announced on its own (`role="alert"`), so it names the server and says what happened (T016), without repeating the
 * heading (T009, T013).
 */
export const OUTAGE_TEXT: Readonly<Record<OutageReason, string>> = {
  'no-answer': "The CMS server didn't answer. Check your connection.",
  'not-responding': "The CMS server isn't responding right now. It may be restarting or busy; try again in a moment.",
  'rate-limited': 'The CMS server is handling too many requests right now. Try again shortly.',
  refused: 'The CMS server refused the session check. If this keeps happening, contact the CMS administrator.',
  'server-error': 'The CMS server ran into a problem on its side.',
  unexpected: "The CMS server sent an answer the CMS doesn't understand.",
}

/** Gateways answer these when the server behind them is down, restarting or overloaded. */
const GATEWAY = new Set([502, 503, 504])

export function outageOf(error: unknown): { readonly reason: OutageReason; readonly detail: string } {
  const detail = errorMessage(error)
  if (error instanceof NetworkError) return { reason: 'no-answer', detail }
  if (error instanceof ApiError && error.status !== null && error.status >= 400) {
    if (GATEWAY.has(error.status)) return { reason: 'not-responding', detail }
    if (error.status === 429) return { reason: 'rate-limited', detail }
    if (error.status === 403) return { reason: 'refused', detail }
    return { reason: 'server-error', detail }
  }
  return { reason: 'unexpected', detail }
}
