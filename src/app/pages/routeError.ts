import { isRouteErrorResponse } from 'react-router'

import { errorMessage } from '@/shared/api'

/** What a route error boundary caught, reduced to what the person can do about it (research §R2). */
export type RouteErrorInfo =
  /** The section's code could not be downloaded: only a page reload can fix it. */
  | { readonly kind: 'chunk' }
  /** The section failed while rendering (or the router reported an error response). */
  | { readonly kind: 'render'; readonly message: string }

// Messages engines and Vite use for a failed dynamic import; there is no standard error type for it.
const CHUNK_MESSAGES = [
  /failed to fetch dynamically imported module/i, // Chromium
  /error loading dynamically imported module/i, // Firefox
  /importing a module script failed/i, // Safari
  /unable to preload css/i, // Vite
  /loading (css )?chunk [\w-]+ failed/i, // webpack-style chunk errors from libraries
]

const GENERIC_MESSAGE = 'Something went wrong'

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return error.name === 'ChunkLoadError' || CHUNK_MESSAGES.some((pattern) => pattern.test(error.message))
}

export function describeRouteError(error: unknown): RouteErrorInfo {
  if (isChunkLoadError(error)) return { kind: 'chunk' }
  if (isRouteErrorResponse(error)) {
    return { kind: 'render', message: [error.status, error.statusText].filter(Boolean).join(' ') }
  }
  // Only an Error's message is shown; anything else thrown (a string, an object) gets the generic text (spec, Edge Cases).
  return { kind: 'render', message: error instanceof Error ? errorMessage(error) : GENERIC_MESSAGE }
}
