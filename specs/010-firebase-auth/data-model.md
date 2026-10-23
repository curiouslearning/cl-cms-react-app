# Data model: Firebase Authentication (Google sign-in)

All in `src/shared/api` unless noted.

## Types (`types.ts`)

```ts
/** The Firebase web settings the server reports (public by design). */
interface FirebaseWebConfig {
  readonly apiKey: string
  readonly authDomain: string
  readonly projectId: string
  /** The tenant of a common (multi-tenant) project; `null` for a dedicated project. */
  readonly tenantId: string | null
}

type SignInMethod =
  | { readonly kind: 'mock'; readonly signInAs: (role: Role) => Promise<SessionInfo> }
  | { readonly kind: 'google'; readonly signIn: () => Promise<SessionInfo> }
```

The placeholder `{ kind: 'redirect'; url }` is removed (T005).

## Google sign-in seam (`googleSignIn.ts`)

```ts
interface GoogleAccount {
  /** Handed to the server once; never logged, shown or stored. */
  readonly idToken: string
  readonly email: string | null
}

interface GoogleSignIn {
  /** Opens Google's account chooser. Rejects with `SignInError` (cancelled / popup-blocked / network / failed). */
  signIn(config: FirebaseWebConfig): Promise<GoogleAccount>
  /** Ends the tab's Google sign-in. Never rejects; does nothing if Google sign-in was never used. */
  signOut(): Promise<void>
}

function signInWithGoogle(
  google: GoogleSignIn,
  config: FirebaseWebConfig,
  exchange: (idToken: string) => Promise<SessionInfo>,
): Promise<SessionInfo>
```

Exchange failure → `SignInError`:

| Exchange rejects with | Reason |
| --------------------- | ------ |
| `SessionExpiredError` (401) | `rejected` |
| `ApiError` status 403 | `not-allowed` (with the account's email) |
| `ApiError` status 503 | `unavailable` (T005, research R12) |
| `NetworkError` | `network` |
| `SignInError` | as it is |
| any other `ApiError` / error | `failed` (its message) |

After any exchange failure, `google.signOut()` runs.

## Errors (`errors.ts`)

```ts
type SignInFailure = 'not-allowed' | 'rejected' | 'unavailable' | 'cancelled' | 'popup-blocked' | 'network' | 'failed'

class SignInError extends ApiError {
  readonly reason: SignInFailure
  readonly email: string | null
}
```

The message is plain text for the UI. It never contains the token.

## Firebase error codes → reason (`firebase/firebaseGoogleSignIn.ts`)

| Code | Reason |
| ---- | ------ |
| `auth/popup-closed-by-user`, `auth/cancelled-popup-request`, `auth/user-cancelled` | `cancelled` |
| `auth/popup-blocked` | `popup-blocked` |
| `auth/network-request-failed`, `auth/timeout`, SDK chunk failed to load | `network` |
| anything else (`auth/invalid-api-key`, `auth/unauthorized-domain`, …) | `failed` ("Google sign-in failed (<code>)") |

## HTTP decoding (`http/dto.ts`)

`Provider = 'mock' | 'firebase'`. `SessionAnswer { provider; firebase: FirebaseWebConfig | null; info }`. `firebase` is
required (all four keys, non-empty; `tenantId` non-empty or null, T014) when the provider is `firebase`, and ignored
otherwise. A sign-in answer that isn't authenticated is an unexpected answer (`failed`, T017).
`info.configured = provider === 'firebase'`.

## Mock (`mock/db.ts`, `mock/fakeGoogle.ts`)

- `db.session.provider: 'mock' | 'firebase'`.
- `FakeGoogleOutcome = { email: string } | { failure: 'cancelled' | 'popup-blocked' | 'network' }`.
- `MockControls.setProvider(provider)`, `MockControls.nextGoogleSignIn(outcome)`, and `MockControls.googleSignedIn`
  (read-only: whether the fake Google sign-in is active, for sign-out tests).
- `MockApiOptions.provider` (initial), `MockRuntimeOptions.onProviderChange`.
