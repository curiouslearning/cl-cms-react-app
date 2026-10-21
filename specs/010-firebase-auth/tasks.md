---
description: "Task list for Firebase Authentication (Google sign-in)"
---

# Tasks: Firebase Authentication (Google sign-in)

**Input**: Design documents from `specs/010-firebase-auth/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/session-contract.md](./contracts/session-contract.md)

**Tests**: required by Constitution III. Each task writes its colocated `*.spec.ts(x)` cases first (named after the
acceptance scenarios), runs them red, then implements. Test and code ship in the same commit, so every commit passes
`npm run verify`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task serves (US1–US4)

---

## Phase 1: Foundational (blocks every story)

- [X] T001 The Google sign-in seam (data-model, research R4, R5): `FirebaseWebConfig` and the `google` kind of
  `SignInMethod` in `src/shared/api/types.ts`; `SignInError` / `SignInFailure` in `src/shared/api/errors.ts` (exported
  from `index.ts`); `src/shared/api/googleSignIn.ts` with `GoogleSignIn`, `GoogleAccount` and `signInWithGoogle`
  (exchange failures → reasons; Google sign-in ended after a failed exchange; adapter failures passed on). Spec:
  `googleSignIn.spec.ts` (success returns the server's session; 401 → rejected, not an expired session; 403 →
  not-allowed with the email; network → network; another server error → failed with its message; Google ended after
  each exchange failure, not after success; an adapter failure is passed on without an exchange; the token is not in
  any error message). (FR-003, FR-004, FR-005, FR-008)

## Phase 2: User Story 4 - Google path in the in-browser mock (P3, needed by US1/US2 tests)

- [X] T002 [US4] The mock's Firebase provider (research R10): `db.session.provider` (seed `mock`), fake Google adapter
  `src/shared/api/mock/fakeGoogle.ts` (default first listed admin, queued outcomes, `mock-google:` tokens), mock
  exchange (401 for a foreign token, 403 off the allowlist, the listed role otherwise), `session.signIn` as a getter
  (role picker or Google), controls `setProvider` / `nextGoogleSignIn` / `googleSignedIn`, `MockApiOptions.provider`;
  `createApi` remembers the provider in sessionStorage (`cms.mock.provider`); `main.tsx` console hint. Specs:
  `fakeGoogle.spec.ts`, `createMockApi.spec.ts` (US4 scenarios 1–4: switch, allowed email signs in with its role,
  stranger 403, queued failures, setting reported), `createApi.spec.ts` (the provider survives a reload). (FR-010)

## Phase 3: User Stories 1 and 2 - Sign in with Google, understand failures (P1)

- [X] T003 [US1] [US2] Sign-in page for Google (`src/features/auth/components/SignInPage.tsx`): "Sign in with Google"
  for the `google` method (no role picker), busy state (disabled, "Signing in…", `aria-busy`), one sign-in at a time,
  the six failure messages (not allowed with email and how to get access, refused, cancelled, blocked, network, other)
  with the button still usable, message cleared on success; optional `onGoogleOffered` prop called once when Google
  is offered. Spec: `SignInPage.spec.tsx` against the mock's Firebase provider (US1 scenarios 1, 3, 4, 5; US2 scenarios
  1–6; edge cases double click, no email, 429 message; axe for the Google, busy and not-allowed states). (FR-001,
  FR-004)
- [X] T004 [US1] The real Firebase adapter (research R1–R3, R7, R11): add `@firebase/app@0.16.2` and
  `@firebase/auth@1.13.6` (exact); `src/shared/api/firebase/sdk.ts` (the only `@firebase/*` importer);
  `src/shared/api/firebase/firebaseGoogleSignIn.ts` with an injectable loader. Spec: `firebaseGoogleSignIn.spec.ts`
  with a fake SDK (initializes with the server's config; in-memory persistence and the popup resolver; tenant set when
  given and cleared when not; `prompt: select_account`; returns the ID token and email; reuses one app for the same
  config and re-initializes for another; Firebase codes → reasons; loader failure → network; sign-out ends Firebase
  when loaded and never loads the SDK otherwise; sign-out never rejects). (FR-002, FR-006, FR-008, US1 scenario 2)
- [X] T005 [US1] [US2] HTTP client for the Firebase provider (contract): `Provider = 'mock' | 'firebase'` and the
  `firebase` config decoder in `http/dto.ts` (required for firebase; malformed → unexpected answer); `http/session.ts`
  offers `{ kind: 'google' }` for firebase and exchanges `POST /api/session { idToken }` through `signInWithGoogle`;
  `createHttpApi` takes a `googleSignIn` option (default: the real adapter); the `redirect` placeholder is removed from
  `types.ts` and `SignInPage` (its "not configured" note now names the server's mock sign-in); fixtures in
  `src/test/contractFixtures.ts`; `startup.spec.ts` proves `@firebase/*` and the adapter stay out of the start-up graph.
  Specs: `dto.spec.ts`, `session.spec.ts` (firebase answer read with its config; missing or malformed config rejected;
  Google offered; token posted and the answer used as the session; 401 refused not expired; 403 not allowed; 503
  unavailable; 400 and 429 messages; mock provider unchanged), `googleSignIn.spec.ts` and `SignInPage.spec.tsx` (503 →
  `unavailable` reason and its "temporarily unavailable" message, research R12, US2 scenario 7), `createHttpApi.spec.ts`, `SignInPage.spec.tsx`, `startup.spec.ts`. (FR-001,
  FR-002, FR-003, FR-005, FR-009, FR-011, US1 scenario 6)
- [X] T006 [US1] Early download hint (research R3): prefetch key `google-sign-in` → `src/shared/api/firebase/sdk.ts` in
  `src/build/prefetchManifest.ts`; `src/app/routes.tsx` passes `onGoogleOffered={() => prefetch(['google-sign-in'])}`
  to the sign-in page, loading `prefetch.ts` with `import()`; `SignedInShell` loads it with `import()` too, so the
  prefetch chunk has no static importer (gate 5's chunk graph). Specs: `prefetchManifest.spec.ts` (the key lists the
  SDK chunk), `routes.spec.tsx` (a Firebase server's sign-in page asks for the hint; the role picker doesn't; the shell
  still hints the likely-next sections). (FR-009)

## Phase 4: User Story 3 - Sign out for the next person (P2)

- [X] T007 [US3] Sign-out ends the Google sign-in (research R8, R9): `http/session.ts` signs out with `DELETE
  /api/session`, then `google.signOut()` in `finally`; the mock's sign-out ends the fake Google sign-in. Specs:
  `session.spec.ts` (DELETE then Google sign-out; Google ended even when DELETE fails; no Google sign-out call
  needed for the role picker), `createMockApi.spec.ts`, `src/app/signInLanding.spec.tsx` (US3 scenarios 1–3 on the
  Google path: sign out on a section, the next account lands home; expired then same account returns, another account
  goes home). (FR-006, FR-007)

## Phase 5: Polish

- [X] T008 [P] Docs: `env.README.md` (the three modes: mock auth, dedicated Firebase project, common project with
  tenant; switched on the API; no `VITE_*` setting; authorized domains; the mock's `setProvider`), `README.md` (sign-in
  section and `cmsMock` handles). (FR-012)
- [X] T009 Update `CHANGELOG.md` under `[Unreleased]`: Google sign-in, the mock Firebase provider, the new dependencies
  and why the umbrella package wasn't used; link to the spec folder.
- [X] T010 Generate `specs/010-firebase-auth/test-plan.md` from `.specify/templates/test-plan-template.md`
  (traceability of every acceptance scenario, coverage from `npm run test:coverage`, `npm run verify` results with
  the start-up JS figure and the SDK chunk size, manual checks against a real Firebase project).

## Phase 6: QA round 1 (2026-10-21, PASS WITH ISSUES)

- [X] T011 Fix T003: keep focus on "Sign in with Google" while it runs. The button stays focusable (`aria-disabled`
  plus the existing one-at-a-time guard) instead of `disabled`, which sent focus to `<body>` and never returned it
  after a failure. Spec: `SignInPage.spec.tsx` (focus stays on the button while busy and after a failure; a click
  while busy does nothing). (Constitution VI)
- [X] T012 Fix T003: axe checks in `src/app/a11y.spec.tsx` for the busy state and for each failure notice (not
  allowed, refused, unavailable, cancelled, blocked, network, other). (SC-005)
- [X] T013 Fix T002: the mock's remembered provider is read only by the development server (`env.DEV`), so a
  deployed mock-mode build keeps the role picker whatever sessionStorage holds (spec clarification). Spec:
  `createApi.spec.ts`.
- [X] T014 Fix T005: the Firebase settings must be non-empty (`apiKey`, `authDomain`, `projectId`; `tenantId` null or
  non-empty), so a misconfigured API gets the "server unavailable" screen (FR-011). Spec: `dto.spec.ts`.
- [X] T015 Fix T004: switching Firebase project no longer gets stuck when deleting the previous app fails (the next
  `initializeApp('cl-cms')` threw `app/duplicate-app` until a reload): each project gets its own app name, and an
  app already initialized under that name is reused. Spec: `firebaseGoogleSignIn.spec.ts`.
- [X] T016 Fix T004: a failure to get the ID token after a successful popup ends the Firebase sign-in and reports a
  retryable failure (network for a network code, otherwise failed). Spec: `firebaseGoogleSignIn.spec.ts`.
- [X] T017 Fix T005: a sign-in answer of 200 with `authenticated: false` is an unexpected answer (a retryable failure
  that ends the Google sign-in), not a silent no-op. Specs: `http/session.spec.ts`, `SignInPage.spec.tsx`.
- [X] T018 Coverage for T005 (QA): app-level tests that `provider: "google"` and a malformed `firebase` reach "server
  unavailable" and that a 401 from `POST /api/session` never shows "session expired" (`App.spec.tsx`); a
  `session.spec.ts` test that a changed `GET /api/me` config is the one passed to Google sign-in.

## Phase 7: QA round 2 (2026-10-21, PASS WITH ISSUES)

- [X] T019 Fix T015: signing out ends the Firebase sign-in of every app the adapter still holds (the current one and
  any kept after a failed `deleteApp`), in parallel and never rejecting, so no earlier project's user survives a
  sign-out (FR-006). Spec: `firebaseGoogleSignIn.spec.ts`.

## Phase 8: Same-origin deployment (runbook F4, orchestrator decision 2026-10-21)

- [X] T020 Serve the API same-origin through Firebase Hosting: `firebase.json` gets the `/api/**` → Cloud Run
  `cl-cms-api` (`us-central1`) rewrite before the SPA fallback, and the `**` header block no longer applies to
  `/api/**` (the API sends its own caching and framing headers); `.env.cms-test` builds `http` with an empty
  `VITE_API_BASE_URL` (same origin, nothing environment-specific baked in); `env.README.md` §3 and `docs/deploy.md`
  explain the same-origin layout (the `__session` cookie, previews' `frame-ancestors 'self'`). Specs:
  `src/app/hosting.spec.ts` (rewrite order, header scope), `createApi.spec.ts` (an empty or absent base URL makes every
  request, preview, icon, image and audio URL relative `/api/...`).

- [ ] T021 Fix T020 (QA round 4): pin the `trailingSlash: false` decision against previews. Firebase documents that
  "The `trailingSlash` attribute does not affect rewrites to dynamic content served by Cloud Functions or Cloud Run"
  (Hosting full-config, "Control trailing slashes"), so the API's `/api/previews/<token>/` entry keeps its slash and
  the setting stays for the SPA's own URLs. `hosting.spec.ts` pins that `/api/**` is a Cloud Run rewrite (the
  documented exemption) whenever `trailingSlash` is set, and that the SPA fallback still covers every non-asset path.
  Docs (`env.README.md` §3, `hosting.spec.ts`) state the `__session` cookie name as a requirement on the API (runbook
  F1, pending), not as a fact.

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006, T007 → T008, T009 → T010. T008 can start after T005. QA fixes T011–T018
follow T010, in order; T019 follows T018; T020 follows T019; T021 follows T020.
