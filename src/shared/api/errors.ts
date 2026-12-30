import type { ValidationIssue } from './types'

export interface ApiErrorOptions extends ErrorOptions {
  /** The server's `X-Request-Id` for the failed request, to quote in a bug report. */
  readonly requestId?: string | null
  /** Seconds from the answer's `Retry-After`: the server says the same request may succeed later. */
  readonly retryAfter?: number | null
  /** The problems the server listed, e.g. a document that doesn't match its schema (422). */
  readonly issues?: readonly ValidationIssue[]
  /** The envelope's machine-readable `code` (contract v4 §7.2), e.g. `SCHEMA_VERSION_TAKEN`. */
  readonly code?: string | null
  /** The envelope's `details`, as sent; read with the typed readers in `schemaErrors.ts`. */
  readonly details?: unknown
}

/** A failed API call. `message` is the server's error text, suitable to show to the user. */
export class ApiError extends Error {
  readonly status: number | null
  readonly requestId: string | null
  readonly retryAfter: number | null
  /** The problems the server listed (spec 008: a 422's `path: message` list); empty when it listed none. */
  readonly issues: readonly ValidationIssue[]
  /** The server's error code (spec 013, research R3); `null` when it sent none. */
  readonly code: string | null
  /** The server's error details, unchecked (`undefined` when it sent none). */
  readonly details: unknown

  constructor(message: string, status: number | null = null, options?: ApiErrorOptions) {
    super(message, options)
    this.name = 'ApiError'
    this.status = status
    this.requestId = options?.requestId ?? null
    this.retryAfter = options?.retryAfter ?? null
    this.issues = options?.issues ?? []
    this.code = options?.code ?? null
    this.details = options?.details
  }
}

/**
 * The server could not be reached: the request got no answer at all (no connection, DNS, CORS, timeout). Distinct
 * from a server error, which is an answer. Implementations pass the original failure as `cause`.
 */
export class NetworkError extends ApiError {
  constructor(message = "Can't reach the CMS server. Check your connection and try again.", options?: ErrorOptions) {
    super(message, null, options)
    this.name = 'NetworkError'
  }
}

/** The session ended (HTTP 401). Handled centrally by `ApiProvider`; pages don't catch it themselves. */
export class SessionExpiredError extends ApiError {
  constructor(message = 'Your session has expired. Sign in again to continue.') {
    super(message, 401)
    this.name = 'SessionExpiredError'
  }
}

/**
 * Why a Google sign-in failed (spec 010): the account isn't on the CMS allowlist (403), the server refused the token
 * (401), the server can't check Google sign-ins right now (503), the Google window was closed or blocked, the network
 * failed, or anything else.
 */
export type SignInFailure = 'not-allowed' | 'rejected' | 'unavailable' | 'cancelled' | 'popup-blocked' | 'network' | 'failed'

/** A failed Google sign-in. Its message is plain text and never contains the Google ID token. */
export class SignInError extends ApiError {
  readonly reason: SignInFailure
  /** The Google account's email, when known (shown for `not-allowed`). */
  readonly email: string | null

  constructor(reason: SignInFailure, message: string, options?: ApiErrorOptions & { readonly status?: number | null; readonly email?: string | null }) {
    super(message, options?.status ?? null, options)
    this.name = 'SignInError'
    this.reason = reason
    this.email = options?.email ?? null
  }
}

/** Thrown by API methods that an implementation does not provide yet. */
export class NotImplementedError extends ApiError {
  constructor(operation: string) {
    super(`${operation} is not implemented yet`)
    this.name = 'NotImplementedError'
  }
}

/** A user-facing message for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return 'Something went wrong'
}

/**
 * Git Issue 62: the field a 400 is about and why, the first of its `details` (`[{ path, message }]`); `null` when it names
 * none.
 */
export function invalidFieldOf(error: unknown): { readonly field: string; readonly message: string } | null {
  if (!(error instanceof ApiError) || error.status !== 400 || !Array.isArray(error.details)) return null
  const [first]: readonly unknown[] = error.details
  if (typeof first !== 'object' || first === null || !('path' in first) || !('message' in first)) return null
  const { path, message } = first
  return Array.isArray(path) && path.length > 0 && typeof message === 'string' ? { field: path.join('.'), message } : null
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

/** Git Issue 40: the content a review names changed since it was read (409). */
export function isReviewedContentChanged(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'REVIEW_CONTENT_CHANGED'
}
