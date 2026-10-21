# Research: Firebase Authentication (Google sign-in)

## R1. Which packages: the scoped `@firebase/app` + `@firebase/auth`, not the umbrella `firebase`

**Accepted by the orchestrator (2026-10-21)** in place of the task's "pin the `firebase` package".

- **Decision**: depend on `@firebase/app@0.16.2` and `@firebase/auth@1.13.6`, pinned exactly. These are the packages
  (and versions) that `firebase@12.19.0` re-exports as `firebase/app` and `firebase/auth`, so the API is the same
  modular SDK. Both were published 2026-09-09 (six weeks before this work).
- **Why**: `firebase@12.19.0` installs every Firebase product, including Firestore, which depends on
  `@grpc/grpc-js@~1.9` with two high-severity advisories (GHSA-m9gg-hp2v-232j, GHSA-f596-whhp-79r4). That's 4 high
  findings from `npm audit` (AGENTS.md §2 requires none). The gRPC code is Node-only and never reaches the browser
  bundle, but the dependency policy is about the install. The scoped pair gives `npm audit`: 0 vulnerabilities, and a
  much smaller install (2 packages plus `@firebase/component`, `@firebase/util`, `@firebase/logger`, `tslib`, `idb`).
- **Why not `firebase@13.0.0`**: it was released 2026-10-07, exactly two weeks ago, and it's a new major. 12.19.0 is
  the last 12.x release.
- **Alternatives**: hand-written Google Identity Services + Firebase REST `signInWithIdp` (rejected: we'd own the popup
  protocol, the tenant handling and the error mapping that the SDK already gets right); `npm overrides` forcing a newer
  grpc-js (rejected: it overrides a dependency we don't use, against Firestore's `~1.9` range).

## R2. Persistence: `inMemoryPersistence`

- **Decision**: `initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver:
  browserPopupRedirectResolver })` instead of `getAuth(app)`.
- **Why**: the CMS session is the API's httpOnly cookie. Firebase is only used to get one ID token at sign-in. With
  in-memory persistence, Firebase writes nothing to IndexedDB or localStorage, so no Firebase refresh token stays
  behind on a shared computer after the tab closes, and the app stores nothing (FR-008). `browserSessionPersistence`
  would keep the Firebase user in sessionStorage across reloads. We never need that, because a reload reads the CMS
  session from the cookie. The popup flow works with in-memory persistence. The redirect flow would not, and we don't
  use it. `initializeAuth` with explicit choices also leaves the IndexedDB and localStorage persistence code out of
  the chunk, while `getAuth` bundles all of them.
- **Consequence**: a reload forgets the Firebase user. Signing out after a reload has nothing to end in Firebase, and
  the CMS cookie is cleared by `DELETE /api/session` as before.

## R3. Lazy loading without the popup being blocked

- **Risk**: browsers allow `window.open` only shortly after a click (transient user activation). Loading the SDK
  chunk on the click puts a network wait between the click and `signInWithPopup`. On a slow first load the popup may
  be blocked (`auth/popup-blocked`).
- **Decision**:
  1. The SDK sits in one module, `src/shared/api/firebase/sdk.ts`, reached only through `import()`. Rolldown makes it
     a lazy chunk.
  2. When the sign-in page offers Google, it **hints** the browser to download that chunk early
     (`<link rel="prefetch">` through the existing prefetch manifest, key `google-sign-in`). This is the constitution's
     allowed form of prefetching (VII): a hint, never an `import()`.
  3. The adapter keeps the loaded module and the `Auth` instance, so a retry calls `signInWithPopup` right after the
     click with no network wait.
  4. A blocked popup shows "allow pop-ups and try again" (US2-4), and the retry then works because of point 3.
- **Alternatives**: `import()` on page mount (rejected: constitution VII forbids prefetching by importing, and a failed
  import stays failed until a reload); `signInWithRedirect` (rejected: it needs persistent storage, a return route and
  third-party-storage workarounds on the auth domain).

## R4. The seam: a `GoogleSignIn` adapter and one shared flow

- **Decision**: `src/shared/api/googleSignIn.ts` defines
  `GoogleSignIn { signIn(config): Promise<GoogleAccount>; signOut(): Promise<void> }` and the flow
  `signInWithGoogle(google, config, exchange)`. The flow gets the account, exchanges the token, maps the failures to a
  `SignInError`, and ends the Google sign-in when the exchange fails. Two adapters implement it:
  `src/shared/api/firebase/firebaseGoogleSignIn.ts` (the real SDK, loaded lazily) and the mock's fake
  (`src/shared/api/mock/fakeGoogle.ts`). The HTTP session and the mock session both call the same flow, so the mock
  exercises the real error mapping (FR-010).
- The UI gets `SignInMethod { kind: 'google'; signIn(): Promise<SessionInfo> }`. It never sees the config or the
  token.

## R5. A 401 from the token exchange is not an expired session

- The transport maps every 401 to `SessionExpiredError` (spec 003). In the HTTP session, the exchange catches it and
  throws `SignInError('rejected')` (FR-005). The session guard only reacts to `SessionExpiredError`, and the sign-in
  page is signed out already, so nothing else changes.

## R6. Endpoint for reading the session

- The client keeps `GET /api/me` (contract A1, confirmed by the orchestrator and cl-cms-express-api 012).

## R7. One Firebase app per configuration

- The adapter initializes a named app on first use, one name per project (`cl-cms-1`, `cl-cms-2`, …). When a later
  call brings a different project it deletes the old app and initializes a new one. If that deletion fails, the old
  app stays registered with Firebase, so the adapter keeps it and reuses it should that project come back (QA round
  1, T015: a single fixed name hit `app/duplicate-app` until a reload). A failure to read the ID token after a
  successful popup ends the Firebase sign-in (T016). `tenantId` is set on the `Auth`
  instance before each popup (`auth.tenantId = config.tenantId`, `null` for a dedicated project).
- `GoogleAuthProvider` gets `setCustomParameters({ prompt: 'select_account' })` (FR-002), so a second person never
  silently reuses the first person's Google account.

## R8. Sign-out order

- `DELETE /api/session` first. Then, in `finally`, `google.signOut()`, which never throws. If the SDK was never
  loaded, the real adapter returns without importing it (FR-006). If the DELETE fails, the person stays signed in to
  the CMS as today, but the Google sign-in is ended anyway (it's harmless, and the next sign-in asks for an account
  regardless).

## R9. D-1 (MIGRATION.md: "after signing out, the next user is sent back to the previous user's page")

- Fixed in spec 005: a deliberate sign-out sets `endedOnPurpose`, so `RequireSession` redirects to `/sign-in` without
  a `from`, and `returnPath` sends a different account home after an expiry. Google sign-in goes through the same
  `accept(info)` and `signOut()` in `SessionProvider` and the same guards, so it can't reintroduce D-1. Regression
  tests cover the Google path in `signInLanding.spec.tsx` (US3-2, US3-3).

## R10. The mock's Firebase provider

- `db.session.provider: 'mock' | 'firebase'` (seed: `mock`). `controls.setProvider(p)` switches it. `createApi`
  remembers it in sessionStorage (`cms.mock.provider`), as it does the role. The fake Google adapter returns
  `{ idToken: 'mock-google:<email>', email }`. By default the email is the first admin on the mock's allowed-users
  list. `controls.nextGoogleSignIn({ email })` or `({ failure: 'cancelled' | 'popup-blocked' | 'network' })` queues
  the next outcome. The mock exchange accepts only `mock-google:` tokens (401 otherwise) and allowlisted emails (403
  otherwise).
- The mock's sign-in still persists the **role** (existing store), so a reload signs in as the first listed user with
  that role. That's acceptable for sample data.

## R11. Testing without the SDK

- Jest never imports `@firebase/*`. The real adapter takes an injectable loader (`() => import('./sdk')` by default),
  and its spec passes a fake SDK that records `initializeApp`, `initializeAuth` options, `tenantId`, custom parameters,
  and the error codes it throws. `tsc -b` still type-checks `sdk.ts` against the real packages.
- `startup.spec.ts` asserts that `@firebase/*` is imported only by `sdk.ts`, and that neither `sdk.ts` nor the
  adapter is in the start-up graph. `npm run size` (gate 5) proves the chunk graph is sound and initial JS is within
  150 kB.

## R12. 503 from the token exchange

- cl-cms-express-api 012 answers 503 `SERVICE_UNAVAILABLE` when it can't fetch Google's public keys. That is neither
  a refused token nor the person's network: `SignInFailure` gains `unavailable`, mapped from an `ApiError` with status
  503, with a "temporarily unavailable, try again in a moment" message (FR-004, US2 scenario 7). Delivered in T005 with
  the rest of the HTTP contract.
