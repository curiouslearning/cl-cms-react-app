import { ApiError, errorMessage, NetworkError, SessionExpiredError, SignInError } from './errors'
import type { FirebaseWebConfig, SessionInfo } from './types'

/** What Google's sign-in returns: the ID token for the server, and the account's email for messages. */
export interface GoogleAccount {
  /** Handed to the server once. Never logged, shown or stored (spec 010, FR-008). */
  readonly idToken: string
  readonly email: string | null
}

/**
 * The Google sign-in itself (spec 010, research R4). The real adapter loads the Firebase SDK on demand
 * (`./firebase/firebaseGoogleSignIn`); the in-browser mock has a fake (`./mock/fakeGoogle`).
 */
export interface GoogleSignIn {
  /** Opens Google's account chooser. Rejects with `SignInError` (cancelled, popup-blocked, network, failed). */
  signIn(config: FirebaseWebConfig): Promise<GoogleAccount>
  /** Ends the tab's Google sign-in. Never rejects; does nothing when Google sign-in was never used. */
  signOut(): Promise<void>
}

/** A failure of Google's window itself, as both adapters report it. */
export type GoogleWindowFailure = 'cancelled' | 'popup-blocked' | 'network'

const WINDOW_FAILURES: Readonly<Record<GoogleWindowFailure, string>> = {
  cancelled: 'The Google sign-in window was closed before sign-in finished.',
  'popup-blocked': 'The browser blocked the Google sign-in window.',
  network: "Can't reach Google sign-in. Check your connection and try again.",
}

export function googleWindowFailure(reason: GoogleWindowFailure, options?: ErrorOptions): SignInError {
  return new SignInError(reason, WINDOW_FAILURES[reason], options)
}

/** The server's refusal of a Google account (or any failure of the token exchange) as a `SignInError`. */
function exchangeFailure(error: unknown, email: string | null): SignInError {
  if (error instanceof SignInError) return error
  // The transport reads every 401 as an ended session; here it means the token was refused (FR-005, research R5).
  if (error instanceof SessionExpiredError) {
    return new SignInError('rejected', "Google sign-in couldn't be verified. Try again.", { status: 401 })
  }
  if (error instanceof NetworkError) {
    return new SignInError('network', "Can't reach the CMS server. Check your connection and try again.", { cause: error })
  }
  if (error instanceof ApiError) {
    if (error.status === 403) {
      return new SignInError('not-allowed', error.message, { status: 403, email, requestId: error.requestId })
    }
    // The server can't fetch Google's keys right now (research R12): retryable, and not the token's fault.
    if (error.status === 503) {
      return new SignInError('unavailable', error.message, { status: 503, requestId: error.requestId, retryAfter: error.retryAfter })
    }
    return new SignInError('failed', error.message, { status: error.status, requestId: error.requestId, retryAfter: error.retryAfter })
  }
  // Not a server answer: its text could echo the request, so it is neither shown nor kept (FR-008).
  return new SignInError('failed', 'Google sign-in failed. Try again.')
}

/**
 * Google sign-in, then the token exchange with the server (spec 010, FR-003). Every failure becomes a `SignInError`;
 * after a failed exchange the Google sign-in is ended so the next try starts clean.
 */
export async function signInWithGoogle(
  google: GoogleSignIn,
  config: FirebaseWebConfig,
  exchange: (idToken: string) => Promise<SessionInfo>,
): Promise<SessionInfo> {
  let account: GoogleAccount
  try {
    account = await google.signIn(config)
  } catch (error) {
    if (error instanceof SignInError) throw error
    throw new SignInError('failed', `Google sign-in failed: ${errorMessage(error)}`)
  }
  try {
    return await exchange(account.idToken)
  } catch (error) {
    await google.signOut()
    throw exchangeFailure(error, account.email)
  }
}
