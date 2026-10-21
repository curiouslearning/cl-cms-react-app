import { googleWindowFailure, type GoogleAccount, type GoogleSignIn, type GoogleWindowFailure } from '../googleSignIn'
import type { FirebaseWebConfig } from '../types'

/** What the next fake Google sign-in does (spec 010, research R10): sign in as an email, or fail like Google's window. */
export type FakeGoogleOutcome = { readonly email: string } | { readonly failure: GoogleWindowFailure }

/** The fake's ID tokens: the mock server accepts only these and reads the email from them. */
export const MOCK_GOOGLE_TOKEN_PREFIX = 'mock-google:'

/** The settings the mock "server" reports for its Firebase provider; the fake never uses them. */
export const MOCK_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: 'mock-api-key',
  authDomain: 'cms-mock.invalid',
  projectId: 'cms-mock',
  tenantId: null,
}

export interface FakeGoogle extends GoogleSignIn {
  /** Sets what the next sign-in does; without one, it signs in as the default email. */
  queue(outcome: FakeGoogleOutcome): void
  /** Whether the fake Google sign-in is active (for sign-out checks). */
  readonly signedIn: boolean
}

/** Google sign-in without Google, for the in-browser mock: tests, local development (spec 010, FR-010). */
export function createFakeGoogle(defaultEmail: () => string): FakeGoogle {
  let next: FakeGoogleOutcome | null = null
  let signedIn = false
  return {
    signIn(): Promise<GoogleAccount> {
      const outcome = next ?? { email: defaultEmail() }
      next = null
      if ('failure' in outcome) return Promise.reject(googleWindowFailure(outcome.failure))
      signedIn = true
      return Promise.resolve({ idToken: `${MOCK_GOOGLE_TOKEN_PREFIX}${outcome.email}`, email: outcome.email })
    },
    signOut(): Promise<void> {
      signedIn = false
      return Promise.resolve()
    },
    queue(outcome) {
      next = outcome
    },
    get signedIn() {
      return signedIn
    },
  }
}
