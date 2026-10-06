import { ApiError, errorMessage, NetworkError } from '@/shared/api'

/** Why the session check failed, as far as the person needs to know (spec 005, US4). */
export type OutageReason = 'no-answer' | 'not-responding' | 'server-error' | 'unexpected'

/** The plain-language sentence for each reason; the technical detail goes in the small print. */
export const OUTAGE_TEXT: Readonly<Record<OutageReason, string>> = {
  'no-answer': "Can't reach the CMS server. Check your connection and try again.",
  'not-responding': "The CMS server isn't responding right now. It may be restarting or busy; try again in a moment.",
  'server-error': 'The CMS server ran into a problem while checking your session.',
  unexpected: "The CMS server sent an answer the CMS doesn't understand.",
}

/** Gateways answer these when the server behind them is down, restarting or overloaded. */
const GATEWAY = new Set([502, 503, 504])

export function outageOf(error: unknown): { readonly reason: OutageReason; readonly detail: string } {
  const detail = errorMessage(error)
  if (error instanceof NetworkError) return { reason: 'no-answer', detail }
  if (error instanceof ApiError && error.status !== null && error.status >= 400) {
    return { reason: GATEWAY.has(error.status) ? 'not-responding' : 'server-error', detail }
  }
  return { reason: 'unexpected', detail }
}
