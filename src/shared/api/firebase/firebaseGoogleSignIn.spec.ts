import { SignInError } from '../errors'
import type { FirebaseWebConfig } from '../types'
import {
  createFirebaseGoogleSignIn,
  type FirebaseAuthHandle,
  type FirebaseCredential,
  type FirebaseGoogleProvider,
  type FirebaseSdk,
} from './firebaseGoogleSignIn'

const dedicated: FirebaseWebConfig = { apiKey: 'key-1', authDomain: 'cms.firebaseapp.com', projectId: 'cms', tenantId: null }
const common: FirebaseWebConfig = { apiKey: 'key-2', authDomain: 'shared.firebaseapp.com', projectId: 'shared', tenantId: 'cms-tenant-x1' }

type FakeSdk = FirebaseSdk<object, FirebaseAuthHandle, FirebaseGoogleProvider, object, object>

const PERSISTENCE = { type: 'NONE' }
const RESOLVER = { resolver: true }

/** A fake of the SDK functions the adapter uses, recording what it was asked (research R11). */
function fakeSdk(popup: () => Promise<FirebaseCredential> = () => Promise.resolve(credential('ed@curiouslearning.org'))) {
  const auths: FirebaseAuthHandle[] = []
  const providers: { params: Record<string, string> | null }[] = []
  const tenantsAtPopup: (string | null)[] = []
  const registered = new Set<string>()
  const sdk = {
    // Like Firebase: a name can't be initialized twice until its app is deleted (app/duplicate-app).
    initializeApp: jest.fn((options: { apiKey: string; authDomain: string; projectId: string }, name: string): object => {
      if (registered.has(name)) throw Object.assign(new Error(`Firebase: App named '${name}' already exists`), { code: 'app/duplicate-app' })
      registered.add(name)
      return { options, name }
    }),
    deleteApp: jest.fn((app: object) => {
      if ('name' in app && typeof app.name === 'string') registered.delete(app.name)
      return Promise.resolve()
    }),
    initializeAuth: jest.fn((_app: object, _deps: { persistence: object; popupRedirectResolver: object }): FirebaseAuthHandle => {
      const auth: FirebaseAuthHandle = { tenantId: null }
      auths.push(auth)
      return auth
    }),
    inMemoryPersistence: PERSISTENCE,
    browserPopupRedirectResolver: RESOLVER,
    newGoogleProvider: (): FirebaseGoogleProvider => {
      const provider = { params: null as Record<string, string> | null }
      providers.push(provider)
      return {
        setCustomParameters: (params: Record<string, string>) => {
          provider.params = params
        },
      }
    },
    signInWithPopup: jest.fn((auth: FirebaseAuthHandle, _provider: FirebaseGoogleProvider) => {
      tenantsAtPopup.push(auth.tenantId)
      return popup()
    }),
    signOut: jest.fn((_auth: FirebaseAuthHandle) => Promise.resolve()),
  } satisfies FakeSdk
  return { sdk, auths, providers, tenantsAtPopup, load: jest.fn(() => Promise.resolve<FakeSdk>(sdk)) }
}

function credential(email: string | null, token = 'id-token-1'): FirebaseCredential {
  return { user: { email, getIdToken: () => Promise.resolve(token) } }
}

const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code })

async function reasonOf(promise: Promise<unknown>): Promise<string> {
  const error: unknown = await promise.catch((e: unknown) => e)
  if (!(error instanceof SignInError)) throw new Error('expected a SignInError')
  return error.reason
}

describe('Firebase Google sign-in adapter (spec 010, FR-002, research R2, R7)', () => {
  it('initializes Firebase with the server’s settings, in-memory persistence and the popup resolver', async () => {
    const fake = fakeSdk()
    await createFirebaseGoogleSignIn(fake.load).signIn(dedicated)
    expect(fake.sdk.initializeApp).toHaveBeenCalledWith({ apiKey: 'key-1', authDomain: 'cms.firebaseapp.com', projectId: 'cms' }, 'cl-cms-1')
    expect(fake.sdk.initializeAuth).toHaveBeenCalledWith(expect.anything(), { persistence: PERSISTENCE, popupRedirectResolver: RESOLVER })
  })

  it('returns the ID token and the account’s email (US1 scenario 3)', async () => {
    const fake = fakeSdk(() => Promise.resolve(credential('ed@curiouslearning.org', 'tok-123')))
    await expect(createFirebaseGoogleSignIn(fake.load).signIn(dedicated)).resolves.toEqual({ idToken: 'tok-123', email: 'ed@curiouslearning.org' })
  })

  it('always asks which Google account to use (US1 scenario 2)', async () => {
    const fake = fakeSdk()
    await createFirebaseGoogleSignIn(fake.load).signIn(dedicated)
    expect(fake.providers[0]?.params).toEqual({ prompt: 'select_account' })
  })

  it('signs in to the tenant of a common project, and to none for a dedicated one', async () => {
    const fake = fakeSdk()
    const google = createFirebaseGoogleSignIn(fake.load)
    await google.signIn(common)
    await google.signIn({ ...common, tenantId: null })
    expect(fake.tenantsAtPopup).toEqual(['cms-tenant-x1', null])
  })

  it('loads the SDK once and reuses the app for the same project', async () => {
    const fake = fakeSdk()
    const google = createFirebaseGoogleSignIn(fake.load)
    await google.signIn(dedicated)
    await google.signIn(dedicated)
    expect(fake.load).toHaveBeenCalledTimes(1)
    expect(fake.sdk.initializeApp).toHaveBeenCalledTimes(1)
  })

  it('replaces the app when the server names another project', async () => {
    const fake = fakeSdk()
    const google = createFirebaseGoogleSignIn(fake.load)
    await google.signIn(dedicated)
    await google.signIn(common)
    expect(fake.sdk.deleteApp).toHaveBeenCalledTimes(1)
    expect(fake.sdk.initializeApp).toHaveBeenLastCalledWith({ apiKey: 'key-2', authDomain: 'shared.firebaseapp.com', projectId: 'shared' }, 'cl-cms-2')
  })

  it('switches project even when deleting the previous app fails, and reuses that app if it comes back (T015)', async () => {
    const fake = fakeSdk()
    fake.sdk.deleteApp.mockRejectedValue(new Error('delete failed'))
    const google = createFirebaseGoogleSignIn(fake.load)
    await google.signIn(dedicated)
    await expect(google.signIn(common)).resolves.toMatchObject({ idToken: 'id-token-1' })
    await expect(google.signIn(dedicated)).resolves.toMatchObject({ idToken: 'id-token-1' })
    await expect(google.signIn(common)).resolves.toMatchObject({ idToken: 'id-token-1' })
    expect(fake.sdk.initializeApp).toHaveBeenCalledTimes(2)
    expect(fake.tenantsAtPopup).toEqual([null, 'cms-tenant-x1', null, 'cms-tenant-x1'])
  })

  it.each([
    ['auth/popup-closed-by-user', 'cancelled'],
    ['auth/cancelled-popup-request', 'cancelled'],
    ['auth/user-cancelled', 'cancelled'],
    ['auth/popup-blocked', 'popup-blocked'],
    ['auth/network-request-failed', 'network'],
    ['auth/timeout', 'network'],
    ['auth/unauthorized-domain', 'failed'],
    ['auth/invalid-api-key', 'failed'],
  ])('reports Firebase’s %s as %s', async (code, reason) => {
    const fake = fakeSdk(() => Promise.reject(firebaseError(code)))
    await expect(reasonOf(createFirebaseGoogleSignIn(fake.load).signIn(dedicated))).resolves.toBe(reason)
  })

  it('names the Firebase code in an unexpected failure', async () => {
    const fake = fakeSdk(() => Promise.reject(firebaseError('auth/unauthorized-domain')))
    await expect(createFirebaseGoogleSignIn(fake.load).signIn(dedicated)).rejects.toThrow("Google couldn't start sign-in (auth/unauthorized-domain).")
  })

  it('reports sign-in code that could not be downloaded as a network failure, and tries again next time', async () => {
    const fake = fakeSdk()
    const load = jest.fn<Promise<FakeSdk>, []>().mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module')).mockResolvedValue(fake.sdk)
    const google = createFirebaseGoogleSignIn(load)
    await expect(reasonOf(google.signIn(dedicated))).resolves.toBe('network')
    await expect(google.signIn(dedicated)).resolves.toMatchObject({ email: 'ed@curiouslearning.org' })
  })

  it('signs out of Firebase once it was used (US3 scenario 1)', async () => {
    const fake = fakeSdk()
    const google = createFirebaseGoogleSignIn(fake.load)
    await google.signIn(dedicated)
    await google.signOut()
    expect(fake.sdk.signOut).toHaveBeenCalledWith(fake.auths[0])
  })

  it('never downloads the SDK just to sign out (US3 scenario 4)', async () => {
    const fake = fakeSdk()
    await createFirebaseGoogleSignIn(fake.load).signOut()
    expect(fake.load).not.toHaveBeenCalled()
  })

  it('never rejects on sign-out', async () => {
    const fake = fakeSdk()
    fake.sdk.signOut.mockRejectedValueOnce(firebaseError('auth/network-request-failed'))
    const google = createFirebaseGoogleSignIn(fake.load)
    await google.signIn(dedicated)
    await expect(google.signOut()).resolves.toBeUndefined()
  })

  it.each([
    ['auth/network-request-failed', 'network'],
    ['auth/internal-error', 'failed'],
  ])('ends the Google sign-in when the ID token can’t be read after the popup (%s → %s, T016)', async (code, reason) => {
    const fake = fakeSdk(() => Promise.resolve({ user: { email: 'ed@curiouslearning.org', getIdToken: () => Promise.reject(firebaseError(code)) } }))
    const google = createFirebaseGoogleSignIn(fake.load)
    await expect(reasonOf(google.signIn(dedicated))).resolves.toBe(reason)
    expect(fake.sdk.signOut).toHaveBeenCalledWith(fake.auths[0])
  })

  it('signs out of every app it still holds, including one kept after a failed deleteApp (T019)', async () => {
    const fake = fakeSdk()
    fake.sdk.deleteApp.mockRejectedValue(new Error('delete failed'))
    const google = createFirebaseGoogleSignIn(fake.load)
    await google.signIn(dedicated)
    await google.signIn(common)
    fake.sdk.signOut.mockRejectedValueOnce(firebaseError('auth/network-request-failed'))
    await expect(google.signOut()).resolves.toBeUndefined()
    expect(fake.sdk.signOut).toHaveBeenCalledWith(fake.auths[0])
    expect(fake.sdk.signOut).toHaveBeenCalledWith(fake.auths[1])
    expect(fake.sdk.signOut).toHaveBeenCalledTimes(2)
  })
})
