# Implementation Plan: Firebase Authentication (Google sign-in)

**Branch**: `010-firebase-auth` (from `009-cms-pickers` at 0627548) | **Date**: 2026-10-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/010-firebase-auth/spec.md`

## Summary

The sign-in page picks its method from the session answer's `provider`: the role picker for `mock` (unchanged), and
"Sign in with Google" for `firebase`. For Google, the HTTP client lazily loads the modular Firebase SDK, initializes it
with the web config from the session answer (tenant when given), opens Google's account chooser in a popup (in-memory
persistence), and exchanges the ID token at `POST /api/session`. The server's answer becomes the session, and the
existing guards send the person to the return page. Failures map to six reasons with their own messages. Sign-out does
`DELETE /api/session` and then ends the Firebase sign-in. One `GoogleSignIn` adapter seam serves the real SDK and a fake
used by the in-browser mock, so mock mode covers the Firebase path too. Decisions: [research.md](./research.md);
shapes: [data-model.md](./data-model.md); contract: [contracts/session-contract.md](./contracts/session-contract.md);
manual runs: [quickstart.md](./quickstart.md).

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict, constitution I flags), React 19

**Primary Dependencies**: MUI 9, React Router 7 (existing). **New runtime**: `@firebase/app` 0.16.2 and
`@firebase/auth` 1.13.6 (the modular SDK as shipped in `firebase@12.19.0`), lazily loaded (research R1).

**Storage**: none new in the app. Firebase uses in-memory persistence (research R2). The mock remembers its provider in
sessionStorage (`cms.mock.provider`), like the role.

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`, `fakeFetch` contract fixtures, a fake
Firebase SDK for the adapter (research R11), and the mock's fake Google sign-in.

**Target Platform**: evergreen desktop browsers (popups allowed after a click).

**Project Type**: single-page web app (`src/`).

**Performance Goals**: start-up JS unchanged at about 134.7 kB of 150 kB. The SDK is a lazy chunk, hinted with
`<link rel="prefetch">` from the sign-in page only for a Firebase server (research R3).

**Constraints**: contract in [contracts/session-contract.md](./contracts/session-contract.md). The API is built in
parallel (cl-cms-express-api 012). Every task commit passes `npm run verify`. No new `VITE_*` setting.

**Scale/Scope**: one sign-in page, the session client (HTTP and mock), one adapter, docs.

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | Session answers are decoded (`firebase` required for that provider); `SignInMethod` and `SignInFailure` are discriminated unions handled exhaustively; Firebase errors arrive as `unknown` and are narrowed by a guard on `code`; no `any`. ✅ |
| II. Feature architecture | The adapter and flow live in `src/shared/api` (the data seam, alongside `http/` and `mock/`); the UI stays in `src/features/auth`; the prefetch hint is passed from `src/app/routes.tsx` as a prop, so the feature doesn't import `app/`. ✅ |
| III. Colocated behaviour tests | Each task writes its `*.spec.ts(x)` cases first, named after the acceptance scenarios; the network is mocked at `fetch` (`fakeFetch`) and the SDK at its module boundary (injected loader). ✅ |
| IV. Green build | `npm run verify` at every commit. ✅ |
| V. MUI UI | The Google button and messages use the shared `Button` / `Notice` and the theme. ✅ |
| VI. Accessibility | The button has an accessible name and a busy state (`aria-busy`, label "Signing in…"); failures are announced (`role="alert"`); axe on each new state. ✅ |
| VII. Performance | The SDK sits behind `import()` in one module; startup.spec and gate 5 prove it is not in the start-up set; the early download is a `<link rel="prefetch">` hint only. ✅ |
| VIII. Spec-driven | This folder; one commit per task. ✅ |
| IX. Dependencies | Justified below; recorded in CHANGELOG. ✅ |

### Dependency justification (AGENTS.md §2)

| Library | Version | Problem solved | Alternatives considered (incl. DIY / existing deps) | Runtime or dev | Size (gzip) | License |
| ------- | ------- | -------------- | --------------------------------------------------- | -------------- | ----------- | ------- |
| `@firebase/app` | 0.16.2 (exact) | Firebase app initialization (needed by auth) | Umbrella `firebase@12.19.0`: same code, but installs Firestore → `@grpc/grpc-js` (4 high advisories) (R1); DIY REST: rejected (R1) | Runtime, lazy chunk | with `@firebase/auth`: one lazy `sdk` chunk, 26.06 kB gzip (86.44 kB raw), not in the start-up set | Apache-2.0 |
| `@firebase/auth` | 1.13.6 (exact) | Google popup sign-in, tenants, ID tokens, error codes | Google Identity Services + REST `signInWithIdp` by hand (owning popup protocol, tenants, errors); no existing dependency does it | Runtime, lazy chunk | with `@firebase/auth`: one lazy `sdk` chunk, 26.06 kB gzip (86.44 kB raw), not in the start-up set | Apache-2.0 |

Checklist: the platform can't do Firebase sign-in on its own; DIY costs clearly more (popup or iframe protocol,
tenant-scoped `signInWithIdp`, token refresh, error mapping); no duplicate library; both are maintained by Google,
typed and tree-shakeable (modular API); `npm audit`: 0 vulnerabilities after install. A runtime dependency outside the
Technology Stack table's rows (it adds no row: auth isn't a stack concern listed there), so no constitution amendment
is needed.

## Project Structure

```text
specs/010-firebase-auth/      spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md,
                              contracts/session-contract.md, checklists/requirements.md, test-plan.md (last task)
src/shared/api/
├── types.ts                  FirebaseWebConfig; SignInMethod gains 'google', loses 'redirect'
├── errors.ts                 SignInError, SignInFailure
├── googleSignIn.ts (+spec)   GoogleSignIn seam, signInWithGoogle flow and failure mapping
├── firebase/
│   ├── sdk.ts                the only module importing @firebase/* (lazy chunk)
│   └── firebaseGoogleSignIn.ts (+spec)  the real adapter (injectable loader)
├── http/dto.ts, session.ts, createHttpApi.ts (+specs)   provider 'firebase', token exchange, sign-out
├── mock/fakeGoogle.ts (+spec), catalog.ts, db.ts, seed.ts, runtime.ts, createMockApi.ts   mock Firebase provider
└── createApi.ts (+spec)      remembers the mock provider
src/features/auth/components/SignInPage.tsx (+spec)     Google button, busy and error states
src/app/routes.tsx, src/build/prefetchManifest.ts       prefetch hint for the SDK chunk
src/app/startup.spec.ts, signInLanding.spec.tsx         budget and D-1 regression
env.README.md, README.md, CHANGELOG.md
```

**Structure Decision**: the sign-in method stays behind `CmsApi.session` (the data seam), so pages never touch
Firebase; `features/auth` only renders `SignInMethod`.

## Complexity Tracking

None: no global state, router or data layer is added.
