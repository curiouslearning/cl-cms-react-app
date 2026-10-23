import { SignInError } from '../errors'
import { googleWindowFailure, type GoogleAccount, type GoogleSignIn } from '../googleSignIn'
import type { FirebaseWebConfig } from '../types'
import type { RealFirebaseSdk } from './sdk'

/** The `Auth` instance as the adapter uses it: the tenant is set before each sign-in (research R7). */
export interface FirebaseAuthHandle {
  tenantId: string | null
}

export interface FirebaseGoogleProvider {
  setCustomParameters(parameters: Record<string, string>): unknown
}

export interface FirebaseCredential {
  readonly user: { readonly email: string | null; getIdToken(): Promise<string> }
}

/**
 * The part of the modular Firebase SDK the adapter uses (`./sdk.ts` supplies the real one with the SDK's own types;
 * tests pass a fake, research R11). Generic over the SDK's handle types, so neither side needs a cast.
 */
export interface FirebaseSdk<
  App,
  Auth extends FirebaseAuthHandle,
  Provider extends FirebaseGoogleProvider,
  Persistence,
  Resolver,
> {
  initializeApp(options: { apiKey: string; authDomain: string; projectId: string }, name: string): App
  deleteApp(app: App): Promise<void>
  initializeAuth(app: App, deps: { persistence: Persistence; popupRedirectResolver: Resolver }): Auth
  readonly inMemoryPersistence: Persistence
  readonly browserPopupRedirectResolver: Resolver
  newGoogleProvider(): Provider
  signInWithPopup(auth: Auth, provider: Provider): Promise<FirebaseCredential>
  signOut(auth: Auth): Promise<void>
}

/** Each project gets its own app name (`cl-cms-1`, `cl-cms-2`, …), so a switch never collides with an app that failed to delete (T015). */
const APP_NAME = 'cl-cms'

const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'])
const NETWORK = new Set(['auth/network-request-failed', 'auth/timeout'])

function codeOf(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null
  return typeof error.code === 'string' ? error.code : null
}

/** A Firebase error as a `SignInError` (data-model: error codes → reason). */
function failureOf(error: unknown): SignInError {
  const code = codeOf(error)
  if (code !== null && CANCELLED.has(code)) return googleWindowFailure('cancelled')
  if (code === 'auth/popup-blocked') return googleWindowFailure('popup-blocked')
  if (code !== null && NETWORK.has(code)) return googleWindowFailure('network')
  return new SignInError('failed', `Google couldn't start sign-in (${code ?? 'unknown error'}).`)
}

/** Which Firebase project a configuration names; the tenant is per sign-in, not per app. */
function projectKey(config: FirebaseWebConfig): string {
  return JSON.stringify([config.apiKey, config.authDomain, config.projectId])
}

/**
 * Google sign-in through Firebase (spec 010, FR-002): the SDK is loaded on the first sign-in and kept, the app is
 * initialized with the server's settings and in-memory persistence (research R2), the tenant is set when the server
 * names one, and Google always asks which account to use.
 */
export function createFirebaseGoogleSignIn<
  App,
  Auth extends FirebaseAuthHandle,
  Provider extends FirebaseGoogleProvider,
  Persistence,
  Resolver,
>(load: () => Promise<FirebaseSdk<App, Auth, Provider, Persistence, Resolver>>): GoogleSignIn {
  type Sdk = FirebaseSdk<App, Auth, Provider, Persistence, Resolver>
  let loading: Promise<Sdk> | null = null
  type Initialized = { readonly sdk: Sdk; readonly key: string; readonly app: App; readonly auth: Auth }
  let current: Initialized | null = null
  /** Apps still registered with Firebase (an earlier project whose deletion failed), reused if it comes back. */
  const kept = new Map<string, Initialized>()
  let created = 0

  const sdkOnce = (): Promise<Sdk> => {
    loading ??= load().catch((error: unknown) => {
      // Let the next click try again.
      loading = null
      throw error
    })
    return loading
  }

  /**
   * The `Auth` for this configuration; a different project replaces the previous app (research R7). If deleting the
   * previous app fails it stays registered, so it is kept and reused should that project come back (T015).
   */
  const authFor = async (sdk: Sdk, config: FirebaseWebConfig): Promise<Auth> => {
    const key = projectKey(config)
    if (current?.key === key) return current.auth
    if (current) {
      const previous = current
      current = null
      kept.set(previous.key, previous)
      await sdk.deleteApp(previous.app).then(
        () => kept.delete(previous.key),
        () => undefined,
      )
    }
    const reused = kept.get(key)
    if (reused) {
      kept.delete(key)
      current = reused
      return reused.auth
    }
    created += 1
    const app = sdk.initializeApp(
      { apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId },
      `${APP_NAME}-${String(created)}`,
    )
    const auth = sdk.initializeAuth(app, {
      persistence: sdk.inMemoryPersistence,
      popupRedirectResolver: sdk.browserPopupRedirectResolver,
    })
    current = { sdk, key, app, auth }
    return auth
  }

  return {
    async signIn(config): Promise<GoogleAccount> {
      let sdk: Sdk
      try {
        sdk = await sdkOnce()
      } catch (cause) {
        throw googleWindowFailure('network', { cause })
      }
      let auth: Auth
      let credential: FirebaseCredential
      try {
        auth = await authFor(sdk, config)
        auth.tenantId = config.tenantId
        const provider = sdk.newGoogleProvider()
        provider.setCustomParameters({ prompt: 'select_account' })
        credential = await sdk.signInWithPopup(auth, provider)
      } catch (error) {
        throw failureOf(error)
      }
      try {
        return { idToken: await credential.user.getIdToken(), email: credential.user.email }
      } catch (error) {
        // Signed in to Google but without a token to show the server: end it, so a retry starts clean (T016).
        await sdk.signOut(auth).catch(() => undefined)
        throw failureOf(error)
      }
    },
    async signOut(): Promise<void> {
      // Never loads the SDK just to sign out (FR-006). Ends every app still held, including one kept after a failed
      // deleteApp, so no earlier project's user survives (T019); in parallel, and never rejecting.
      const held = [...(current ? [current] : []), ...kept.values()]
      await Promise.allSettled(held.map((app) => app.sdk.signOut(app.auth)))
    },
  }
}

/** The real adapter: the SDK is downloaded, as its own lazy chunk, on the first Google sign-in (research R3). */
export function firebaseGoogleSignIn(): GoogleSignIn {
  return createFirebaseGoogleSignIn((): Promise<RealFirebaseSdk> => import('./sdk').then((m) => m.sdk))
}
