import { ApiError, NetworkError, SessionExpiredError } from '../errors'
import { isReviewer, type ReviewerRole, type Role, type SessionUser } from '../types'
import type { MockDb, MockProvider } from './db'
import { MOCK_GOOGLE_TOKEN_PREFIX } from './fakeGoogle'

/** `signed-in`, `editor` and `admin` are staff's; `reviewer` is either reviewer role, or name one (Git Issue 61). */
export type Access = 'public' | 'signed-in' | 'editor' | 'admin' | 'reviewer' | ReviewerRole

export interface MockRuntimeOptions {
  /** Artificial latency per call, so loading states show. 0 in tests. */
  readonly delayMs: number
  readonly now: () => Date
  /** Base URL of static assets (the demo preview page). */
  readonly assetBase: string
  /**
   * The API base URL the public addresses point at (launch: spec 008, research R3; recordings: spec 009); `''` = the
   * CMS's own origin.
   */
  readonly apiBaseUrl: string
  /**
   * Stands in for the API's server-side fetch of an app's schema for the builder's one-time import (contract v5 §4):
   * the parsed answer of `schemaUrl`, or an `Error` whose message is why it couldn't be loaded.
   */
  readonly fetchSchema: (schemaUrl: string) => unknown
  /** Told whenever the signed-in role changes (`null` = signed out), e.g. to survive page reloads. */
  readonly onSessionChange: (role: Role | null) => void
  /** Told whenever the reported sign-in provider changes (spec 010), e.g. to survive page reloads. */
  readonly onProviderChange: (provider: MockProvider) => void
}

/** Shared state and plumbing for the mock API namespaces. */
export class MockRuntime {
  db: MockDb
  readonly options: MockRuntimeOptions
  private pendingFailure: { readonly kind: 'server'; readonly message: string } | { readonly kind: 'network' } | null =
    null
  private offline = false

  constructor(db: MockDb, options: MockRuntimeOptions) {
    this.db = db
    this.options = options
  }

  nowIso(): string {
    return this.options.now().toISOString()
  }

  get user(): SessionUser | null {
    return this.db.session.user
  }

  /** Email for audit fields (`updatedBy`, `addedBy` …). */
  actor(): string | null {
    return this.db.session.user?.email ?? null
  }

  failNext(message: string): void {
    this.pendingFailure = { kind: 'server', message }
  }

  failNextNetwork(): void {
    this.pendingFailure = { kind: 'network' }
  }

  setOffline(offline: boolean): void {
    this.offline = offline
  }

  expireSession(): void {
    this.signOut()
  }

  signOut(): void {
    this.db.session.user = null
    this.options.onSessionChange(null)
  }

  /** As `GET /api/me` answers it, where the setting is on: an admin adds reviewers (Git Issue 61), staff use review assignments (Git Issue 62). */
  private permissionsOf(role: Role): Pick<SessionUser, 'canAddReviewers' | 'canUseReviewAssignments'> {
    if (!this.db.reviewersEnabled) return {}
    return { ...(role === 'admin' ? { canAddReviewers: true } : {}), ...(isReviewer(role) ? {} : { canUseReviewAssignments: true }) }
  }

  signInAs(role: Role): SessionUser {
    const listed = this.db.users.find((u) => u.role === role)
    const user: SessionUser = {
      email: listed?.email ?? `${role}@curiouslearning.org`,
      name: null,
      picture: null,
      role,
      ...this.permissionsOf(role),
    }
    this.db.session.user = user
    this.options.onSessionChange(role)
    return user
  }

  setProvider(provider: MockProvider): void {
    this.db.session.provider = provider
    this.options.onProviderChange(provider)
  }

  /**
   * The mock server's side of Google sign-in (spec 010, research R10): only the fake's tokens are accepted (401
   * otherwise, as the API answers an invalid token) and only emails on the allowed-users list (403 otherwise).
   */
  signInWithGoogleToken(idToken: string): SessionUser {
    if (!idToken.startsWith(MOCK_GOOGLE_TOKEN_PREFIX)) throw new SessionExpiredError('Invalid Google ID token')
    const email = idToken.slice(MOCK_GOOGLE_TOKEN_PREFIX.length).toLowerCase()
    const listed = this.db.users.find((u) => u.email.toLowerCase() === email)
    if (!listed) throw new ApiError(`${email} is not allowed to use the CMS`, 403)
    const user: SessionUser = { email: listed.email, name: null, picture: null, role: listed.role, ...this.permissionsOf(listed.role) }
    this.db.session.user = user
    this.options.onSessionChange(listed.role)
    return user
  }

  /**
   * Runs one API call: latency, a simulated outage or injected failure, session and role checks, then the handler. The result is
   * deep-cloned so callers never hold references into the database.
   */
  async call<T>(access: Access, handler: () => T): Promise<T> {
    if (this.options.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.options.delayMs))
    }
    if (this.offline) throw new NetworkError()
    const failure = this.pendingFailure
    if (failure !== null) {
      this.pendingFailure = null
      switch (failure.kind) {
        case 'network':
          throw new NetworkError()
        case 'server':
          throw new ApiError(failure.message, 500)
        default: {
          const exhaustive: never = failure
          return exhaustive
        }
      }
    }
    if (access !== 'public') {
      const user = this.db.session.user
      // Like the HTTP client, any 401 surfaces as SessionExpiredError.
      if (!user) throw new SessionExpiredError()
      const forReviewers = access === 'reviewer' || access === 'asset-reviewer' || access === 'game-reviewer'
      if (isReviewer(user.role) && !forReviewers) throw new ApiError('Reviewers can only use their review pages', 403)
      if (forReviewers && (access === 'reviewer' ? !isReviewer(user.role) : user.role !== access)) {
        throw new ApiError('Insufficient permissions', 403)
      }
      if (access === 'editor' && user.role === 'contributor') {
        throw new ApiError('Read-only access: contributors cannot modify content', 403)
      }
      if (access === 'admin' && user.role !== 'admin') {
        throw new ApiError('Admin access required', 403)
      }
    }
    return structuredClone(handler())
  }
}

export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/**
 * A public address as the API builds it (`<public base><path>`): the mock stands in for the server with
 * `VITE_API_BASE_URL`, resolved against the CMS's origin when relative (spec 008 research R3, spec 009 research R4).
 */
export function publicApiUrl(apiBaseUrl: string, path: string, origin: string): string {
  return new URL(`${apiBaseUrl}${path}`, origin).href
}

export function badRequest(message: string): ApiError {
  return new ApiError(message, 400)
}

export function notFound(message: string): ApiError {
  return new ApiError(message, 404)
}
