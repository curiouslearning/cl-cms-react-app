# Test Plan: Firebase Authentication (Google sign-in)

**Feature**: `specs/010-firebase-auth/` | **Branch**: `010-firebase-auth` | **Date**: 2026-10-21
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: Google sign-in for a Firebase server (dedicated or common project with a tenant). The method is chosen from the
  server's `provider`, the token is exchanged at `POST /api/session`, and the person returns to the requested page.
  The role picker is unchanged for a mock-auth server, and the SDK is a lazy chunk.
- US2: the seven failure messages (not allowed, refused, unavailable 503, cancelled, blocked, network, other) and
  retrying after each.
- US3: sign-out ends the CMS session and the Google sign-in. D-1 stays fixed on the Google path.
- US4: the in-browser mock's Firebase provider with a fake Google sign-in.

### Out of scope

- The real Firebase popup and Google's account chooser in a browser. Jest never loads `@firebase/*`: the adapter is
  tested against a fake SDK, and `sdk.ts` is type-checked against the real packages. Manual checks are in §5.
- The API's token verification and allowlist (cl-cms-express-api 012).
- Firebase project setup (authorized domains, tenants): infrastructure (devops Firebase module).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components, app) | Jest + React Testing Library + user-event, jest-axe | `src/features/auth/components/SignInPage.spec.tsx`, `src/app/{App,signInLanding,routes,a11y}.spec.tsx` |
| Data seam                  | Jest, `fakeFetch` contract fixtures, fake SDK, fake Google | `src/shared/api/googleSignIn.spec.ts`, `src/shared/api/firebase/firebaseGoogleSignIn.spec.ts`, `src/shared/api/http/{session,dto,createHttpApi}.spec.ts`, `src/shared/api/mock/{fakeGoogle,createMockApi}.spec.ts`, `src/shared/api/createApi.spec.ts` |
| Bundle                     | `startup.spec.ts` (static import graph), `npm run size` (chunk graph + 150 kB budget), `prefetchManifest.spec.ts` | `src/app`, `src/build`, `scripts/initial-js.mjs` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build                           | `npm run build`                                  |
| Manual / exploratory       | Browser against a real Firebase project (§5)    | n/a                                              |

**Environments**: Node 22 (Windows 11), jsdom (automated). Manual: Chrome/Edge, Firefox and Safari (latest).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1-1 | Firebase server → "Sign in with Google", no role picker | `SignInPage.spec.tsx` → "offers Google sign-in and no role picker for a Firebase server (US1 scenario 1)", "offers Google sign-in against a Firebase server (spec 010)"; `http/session.spec.ts` → "offers Google sign-in once the server reports the Firebase provider (US1 scenario 1)"; `App.spec.tsx` → "offers Sign in with Google, and no role picker, when the server uses Firebase (spec 010)" | `SignInPage.tsx`, `http/session.ts` | ✅ Pass |
| US1-2 | Account chooser always shown, server's project, tenant when named | `firebaseGoogleSignIn.spec.ts` → "always asks which Google account to use (US1 scenario 2)", "initializes Firebase with the server’s settings, in-memory persistence and the popup resolver", "signs in to the tenant of a common project, and to none for a dedicated one", "replaces the app when the server names another project"; `http/session.spec.ts` → "signs in to Google with the reported settings and posts the ID token; the answer is the session (US1 scenarios 2–3)" | `firebase/firebaseGoogleSignIn.ts` | ✅ Pass |
| US1-3 | Token handed to the server, signed in with its role, continues to the requested page | `SignInPage.spec.tsx` → "signs in with the chosen Google account and the role the server reports (US1 scenario 3)"; `signInLanding.spec.tsx` → "opens a bookmarked address after signing in with Google (spec 010, US1 scenario 3)"; `App.spec.tsx` → "signs in with Google against the server and opens the CMS (spec 010, US1 scenario 3)"; `googleSignIn.spec.ts` → "hands the Google ID token to the server and returns its session" | `googleSignIn.ts`, `SignInPage.tsx` | ✅ Pass |
| US1-4 | Busy state, can't click again | `SignInPage.spec.tsx` → "shows that sign-in is under way and runs one sign-in at a time (US1 scenario 4, double click)" | `SignInPage.tsx` | ✅ Pass |
| US1-5 | Mock-auth server → role picker unchanged | `SignInPage.spec.tsx` → "keeps the role picker for a mock-auth server (US1 scenario 5)", "explains when Google sign-in is not configured: a mock-auth server offers the role picker", plus the existing role-picker cases; `http/session.spec.ts` → "offers the role picker once the server reports mock sign-in, signing in with POST /api/session" | `SignInPage.tsx`, `http/session.ts` | ✅ Pass |
| US1-6 | SDK not in the start-up download | `startup.spec.ts` → "is imported by src/shared/api/firebase/sdk.ts only", "reaches sdk.ts only through import(), never a static import", "follows the real start-up import graph" (adapter and `sdk.ts` listed as lazy); `npm run size` → chunk graph sound, initial JS 135.99 kB; `sdk` chunk 26.06 kB gzip, lazy | `firebase/sdk.ts` | ✅ Pass |
| US2-1 | 403 → not allowed, email, how to get access, try another account | `SignInPage.spec.tsx` → "tells a person whose account is not allowed which email it was and how to get access (US2 scenario 1)"; `googleSignIn.spec.ts` → "reports an account off the allowlist (403) as not allowed, with its email"; `http/session.spec.ts` → "reports an account off the allowlist (403) as not allowed (US2)", "shows the email Google returned when the account is not allowed" | `SignInPage.tsx`, `googleSignIn.ts` | ✅ Pass |
| US2-2 | 401 → couldn't be verified, not "session expired" | `SignInPage.spec.tsx` → "explains a refused token (US2 scenario 2) and keeps Google sign-in available"; `googleSignIn.spec.ts` → "reports a refused token (401) as rejected, not as an expired session"; `http/session.spec.ts` → "reports a refused token (401) as rejected, not an expired session (US2)" | `googleSignIn.ts` | ✅ Pass |
| US2-3 | Window closed → cancelled | `SignInPage.spec.tsx` → "explains a closed window (US2 scenario 3) …"; `firebaseGoogleSignIn.spec.ts` → "reports Firebase’s auth/popup-closed-by-user as cancelled" (and `cancelled-popup-request`, `user-cancelled`) | `firebase/firebaseGoogleSignIn.ts` | ✅ Pass |
| US2-4 | Window blocked → allow pop-ups | `SignInPage.spec.tsx` → "explains a blocked window (US2 scenario 4) …"; `firebaseGoogleSignIn.spec.ts` → "reports Firebase’s auth/popup-blocked as popup-blocked" | `SignInPage.tsx` | ✅ Pass |
| US2-5 | Network (Google, code download, server) → connection failed | `SignInPage.spec.tsx` → "explains a network failure (US2 scenario 5) …"; `firebaseGoogleSignIn.spec.ts` → "reports Firebase’s auth/network-request-failed as network", "reports sign-in code that could not be downloaded as a network failure, and tries again next time"; `googleSignIn.spec.ts` → "reports a server that cannot be reached as a network failure" | `googleSignIn.ts`, adapter | ✅ Pass |
| US2-6 | Retry starts afresh; success clears the message | `SignInPage.spec.tsx` → "starts afresh on retry, and a successful retry clears the message (US2 scenario 6)"; `googleSignIn.spec.ts` → "ends the Google sign-in after %s, so the next try starts clean" | `SignInPage.tsx` | ✅ Pass |
| US2-7 | 503 → temporarily unavailable, not refused | `SignInPage.spec.tsx` → "explains a server that cannot check sign-ins (US2 scenario 7) …"; `googleSignIn.spec.ts` → "reports a server that cannot check Google sign-ins right now (503) as unavailable (research R12)"; `http/session.spec.ts` → "reports a server that cannot check sign-ins (503) as unavailable (US2)" | `googleSignIn.ts`, `SignInPage.tsx` | ✅ Pass |
| US3-1 | Sign-out ends the CMS session and the Google sign-in | `http/session.spec.ts` → "ends the Google sign-in after the CMS session (spec 010, US3 scenario 1)", "ends the Google sign-in even when the server cannot be reached, and reports the failure (research R8)"; `firebaseGoogleSignIn.spec.ts` → "signs out of Firebase once it was used (US3 scenario 1)", "never rejects on sign-out"; `createMockApi.spec.ts` → "signing out ends the fake Google sign-in too (US3 scenario 1)" | `http/session.ts`, adapter | ✅ Pass |
| US3-2 | Next account starts on the home page (D-1) | `signInLanding.spec.tsx` → "ends the Google sign-in and starts the next account on the default page after a sign-out (scenarios 1–2)" | `guards.tsx` (unchanged), `SessionProvider.tsx` | ✅ Pass |
| US3-3 | After expiry: same account returns, another goes home | `signInLanding.spec.tsx` → "returns the same account to its page after its session expired (scenario 3)", "starts another account on the default page after someone else’s session expired (scenario 3)" | `guards.tsx` (unchanged) | ✅ Pass |
| US3-4 | SDK not downloaded just to sign out | `firebaseGoogleSignIn.spec.ts` → "never downloads the SDK just to sign out (US3 scenario 4)" | adapter | ✅ Pass |
| US4-1 | Mock switched to Firebase offers Google; survives reload | `createMockApi.spec.ts` → "offers the role picker by default and Google once switched to the Firebase provider (scenario 1)", "reports the provider switch, so it can be remembered"; `createApi.spec.ts` → "keeps the mock’s Firebase provider across page loads in the tab (spec 010, US4 scenario 1)", "ignores an unknown stored provider" | `mock/*`, `createApi.ts` | ✅ Pass |
| US4-2 | Listed email signs in with its role | `createMockApi.spec.ts` → "signs in a listed email with its listed role (scenario 2)", "signs in as the first listed admin by default"; `fakeGoogle.spec.ts` | `mock/runtime.ts`, `mock/fakeGoogle.ts` | ✅ Pass |
| US4-3 | Unlisted email → not-allowed message | `createMockApi.spec.ts` → "refuses an email that is not on the list as not allowed (scenario 3)"; `SignInPage.spec.tsx` (US2-1 case runs on the mock); `a11y.spec.tsx` → "the Google sign-in screen, and its not-allowed message (spec 010)" | `mock/runtime.ts` | ✅ Pass |
| US4-4 | Queued cancelled / blocked / network failures | `createMockApi.spec.ts` → "fails with a queued %s failure (scenario 4)"; `fakeGoogle.spec.ts` → "fails like Google’s window: %s" | `mock/fakeGoogle.ts` | ✅ Pass |
| US4-5 | Mock mode never downloads the real SDK | Structural: `firebaseGoogleSignIn.ts` is imported only by `http/createHttpApi.ts` (loaded only in `http` mode by `createApi`, `createApi.spec.ts` → "loads the data layer on demand…"), and `startup.spec.ts` → "is imported by src/shared/api/firebase/sdk.ts only". No runtime test loads mock mode in a real browser; covered by the import structure | `createApi.ts` | ✅ Pass (structural) |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Firebase answer without or with malformed settings → unexpected answer (FR-011) | `dto.spec.ts` → "rejects a firebase session whose settings are %s (FR-011)"; `http/session.spec.ts` → "rejects a firebase answer without its settings as unexpected (FR-011)" | ✅ |
| `firebase` key with provider `mock` ignored | `dto.spec.ts` → "ignores Firebase settings when the provider is mock (spec 010)" | ✅ |
| Retired `provider: "google"` rejected | `dto.spec.ts` → "rejects the retired google provider" | ✅ |
| Server switches project between sign-ins | `firebaseGoogleSignIn.spec.ts` → "replaces the app when the server names another project" | ✅ |
| Double click → one sign-in | `SignInPage.spec.tsx` → "shows that sign-in is under way and runs one sign-in at a time …" | ✅ |
| No email from Google | `SignInPage.spec.tsx` → "still explains a refusal when Google gave no email (edge case)" | ✅ |
| 429 rate limit, 400 malformed | `SignInPage.spec.tsx` → "explains a rate limit (edge case) …"; `http/session.spec.ts` → "reports a malformed request (400) as failed", "reports a rate limit (429) as failed" | ✅ |
| Google ended after a failed exchange | `googleSignIn.spec.ts` → "ends the Google sign-in after %s, so the next try starts clean"; `http/session.spec.ts` (each failure asserts `signOut`) | ✅ |
| Sign-out with the server unreachable | `http/session.spec.ts` → "ends the Google sign-in even when the server cannot be reached, and reports the failure (research R8)" | ✅ |
| ID token never in messages (FR-008) | `googleSignIn.spec.ts` → "never puts the ID token in an error message (FR-008)" | ✅ |
| Unexpected Firebase codes named | `firebaseGoogleSignIn.spec.ts` → "names the Firebase code in an unexpected failure", `auth/unauthorized-domain`, `auth/invalid-api-key` → failed | ✅ |
| Download hint only when Google is offered; shell hints kept | `SignInPage.spec.tsx` → "asks once for the early download of Google sign-in, only when it is offered (FR-009)"; `routes.spec.tsx` → "hints the Firebase SDK while a Firebase server’s sign-in page offers Google", "hints nothing for the role picker", "still hints the signed-in person’s likely-next sections from the shell (spec 004, T041)"; `prefetchManifest.spec.ts` → "hints the Firebase SDK chunk for Google sign-in (spec 010, research R3)" | ✅ |

### QA round 1 (2026-10-21, PASS WITH ISSUES) → T011–T018

| Finding | Fix | Covered by | Status |
| ------- | --- | ---------- | ------ |
| Focus fell to `<body>` on the disabled busy button | T011: `aria-disabled` + one-at-a-time guard | `SignInPage.spec.tsx` → "keeps keyboard focus on the button while signing in and after a failure (QA round 1, T011)" | ✅ |
| Axe not run on the busy state and each notice (SC-005) | T012 | `a11y.spec.tsx` → "the Google sign-in screen in each state … while signing in", "with the %s notice" (7 reasons) | ✅ |
| Deployed mock build honoured a stored provider | T013: only `env.DEV` reads it | `createApi.spec.ts` → "keeps the role picker in a deployed mock-mode build whatever the tab stored (spec 010, T013)" | ✅ |
| Empty Firebase settings accepted | T014: non-empty strings | `dto.spec.ts` → "rejects a firebase session whose settings are with an empty API key (T014)" (and blank domain, empty project, empty tenant); `App.spec.tsx` → "… a firebase answer with an empty project …" | ✅ |
| Project switch stuck after a failed `deleteApp` | T015: one app name per project, failed deletions kept and reused | `firebaseGoogleSignIn.spec.ts` → "switches project even when deleting the previous app fails, and reuses that app if it comes back (T015)" | ✅ |
| `getIdToken()` failure after the popup | T016: Firebase sign-out + retryable failure | `firebaseGoogleSignIn.spec.ts` → "ends the Google sign-in when the ID token can’t be read after the popup (%s → %s, T016)" | ✅ |
| 200 with `authenticated:false` silently ignored | T017: unexpected answer, retryable | `http/session.spec.ts` → "reports a success that is not signed in as an unexpected answer, and ends the Google sign-in (T017)"; `SignInPage.spec.tsx` → "says so when the server answers a Google sign-in without signing in (T017)" | ✅ |
| Coverage gaps | T018 | `App.spec.tsx` → "shows the session-check failure screen, not a sign-in screen, for %s …", "never says the session expired when the server refuses the Google token (401) …"; `http/session.spec.ts` → "signs in with the settings of the latest session answer when the server changed project (T018)" | ✅ |

## 5. Manual & Exploratory Checklist

Against cl-cms-express-api 012 with `AUTH_PROVIDER=firebase` ([quickstart.md](./quickstart.md)):

- [ ] Dedicated project: sign in with an allowed account; land on the requested page; name and picture survive a reload
- [ ] Common project with a tenant: the account chooser signs in to the tenant; an account from outside the tenant is refused
- [ ] Not-allowed account: the message shows its email; "Sign in with a different Google account" opens the chooser again
- [ ] Close the popup; block pop-ups (Safari and Firefox defaults); disconnect the network mid-sign-in: each message, then a retry
- [ ] First visit on a throttled connection ("Slow 4G"): the popup isn't blocked (the hint has warmed the cache); if blocked, the retry opens it
- [ ] Sign out, then sign in as another account: the chooser asks, and you start on Languages
- [ ] DevTools → Application: no Firebase entries in IndexedDB, localStorage or sessionStorage; Network: the `sdk-*.js` chunk loads only on the Google sign-in page
- [ ] Keyboard only: Tab to "Sign in with Google", Enter starts it; screen reader announces the busy label and the failure alert
- [ ] Cross-browser: Chrome, Edge, Firefox, Safari (latest)
- [ ] `npm run smoke:prod` (mock mode) still passes

## 6. Results

### Latest gates (after T018, 2026-10-21)

Lint ✅, typecheck ✅, test ✅ 2527/2527 (137 suites, Jest at half the cores), build ✅, size ✅ 135.99 kB of 150 kB with
a sound chunk graph. Each of T011–T018 passed all five gates before its commit.

### `npm run verify` (branch tip after T009, 2026-10-21)

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅ | oxlint, 0 errors |
| typecheck   | ✅ | `tsc -b`, strict, tests included |
| test        | ✅ 2503/2503 (137 suites) | |
| build       | ✅ | Vite production build |
| size        | ✅ 135.99 kB of 150 kB initial JS | Chunk graph: 67 chunks, no cycles, lazy chunks only loaded lazily. Firebase `sdk` chunk 26.06 kB gzip (86.44 kB raw), lazy; was 134.7 kB at the 009 tip (+1.3 kB: the session decoder, errors and the mock-provider store) |

Every task commit passed the five gates (Jest at half the cores on this shared machine, then build and size). The one
failure seen was the first full `npm run verify` at T001: a 15 s timeout in `ContentFormPage.spec.tsx` ("fills an
edited content…"), a pre-existing, load-sensitive suite unrelated to this feature that passes alone (§7).

### Coverage (`npm run test:coverage`, 2503 tests)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| Whole app | 95.7% | 88.81% | 97.21% | 97.48% |
| `src/shared/api/googleSignIn.ts` | — | 92.85% | 100% | 100% |
| `src/shared/api/firebase/firebaseGoogleSignIn.ts` | — | 88% | 78.57% | 100% |
| `src/shared/api/firebase/sdk.ts` | — | — | 0% | 0% (never loaded in Jest by design; type-checked) |
| `src/shared/api/http/session.ts`, `http/dto.ts` | — | 100% | 100% | 100% |
| `src/shared/api/mock/fakeGoogle.ts` | — | 100% | 100% | 100% |
| `src/features/auth/components/SignInPage.tsx` | — | 88.37% | 100% | 95.45% |

## 7. Known Gaps & Risks

- **The real SDK isn't exercised automatically.** `sdk.ts` is 0% covered in Jest (by design: no `@firebase/*` in
  Jest), and the popup can't run in jsdom. Mitigation: the adapter is tested against a fake with the SDK's own types
  (`sdk.ts` must type-check against the real packages), plus §5 against a real project. A browser smoke test against a
  Firebase emulator would close this; follow-up.
- **Popup blocking on a cold first load.** The download hint and the cached SDK make it unlikely, and a blocked popup
  has its own message and works on retry. §5 checks it on a throttled connection.
- **Firebase project settings** (authorized domains, tenant) are infrastructure. Test is handled by devops; prod
  needs the same before the prod API switches to `firebase`.
- **`ContentFormPage.spec.tsx` timeout under load** (pre-existing, spec 008): one 15 s timeout when the machine was
  shared. Not related to this feature; worth raising the timeout or splitting the suite.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-21 | Ready for QA |
| Reviewer  |      |      |          |
