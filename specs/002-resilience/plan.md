# Implementation Plan: CMS Resilience

**Branch**: `002-resilience` (stacked on `001-cms-frontend`) | **Date**: 2026-10-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-resilience/spec.md`

## Summary

Four resilience fixes on the spec 001 app, still on mock data:

1. A new `NetworkError` (a subclass of `ApiError`) in `src/shared/api/errors.ts` marks "no answer from the server".
   The mock can simulate it for one call (`failNextNetwork()`) or for every call (`setOffline(true)`).
2. `SessionState` gains an `unavailable` variant. `SessionProvider` only treats "no user" and a 401 as signed out;
   every other start-up failure becomes `unavailable`, which the auth guards render as a "Can't reach the CMS server"
   screen with Retry.
3. React Router `errorElement`s at two levels: a section-level boundary inside the signed-in layout (header and nav
   stay usable) and a page-level boundary around everything. One `RouteErrorPage` component tells a failed code
   download (chunk load) from a render crash and offers "Try again" (re-navigate to the same location) and/or
   "Reload page".
4. `AppLayout` shows an error toast "Couldn't sign out: <reason>" when sign-out fails (not for an ended session).

Keyboard-only checks for the User Story 4 flows use the existing `@testing-library/user-event` (`tab`, `keyboard`)
through a small `tabTo` test helper. No dependency is added. Missing coverage in `src/app` and
`DeliveryStatusProvider` is closed with targeted specs.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict, Constitution I), React 19.2

**Primary Dependencies**: unchanged: React Router 7.18 (`errorElement`, `useRouteError`, `isRouteErrorResponse`),
shadcn/ui primitives, Tailwind CSS v4

**Storage**: none

**Testing**: Jest 30 + jsdom (babel-jest), React Testing Library, user-event 14, jest-dom. Colocated specs.

**Target Platform**: evergreen desktop browsers (as in 001)

**Project Type**: single-page web application (frontend only)

**Performance Goals**: entry chunk stays under 150 kB gzip (Constitution VII). The new code is a few hundred lines and
lives in the entry chunk because the error pages must work when a section chunk fails.

**Constraints**: the error pages must not depend on a lazily loaded chunk; WCAG 2.2 AA; no new dependency.

**Scale/Scope**: about 8 source files changed or added, 4 user stories.

### New dependencies (Constitution IX)

None. The dependency checklist was considered for keyboard testing: `user-event` already provides `tab()`,
`keyboard()` and real focus movement in jsdom, so a library such as `jest-axe` or Playwright is not necessary for this
scope (research §R5).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How this plan complies |
| --------- | ------ | ---------------------- |
| I. Strict type safety | ✅ | `SessionState` stays a discriminated union and every `switch` over it keeps its `never` check. `describeRouteError` narrows `unknown` with type guards; no casts. |
| II. Feature-driven architecture | ✅ | `NetworkError` and the mock controls live in `shared/api` (every feature consumes them). The unavailable screen lives in `features/auth` (it belongs to the session). `RouteErrorPage` and `describeRouteError` live in `src/app/pages` (composition root). `reloadPage()` stays in `src/app/pages` (its only consumer; Principle II moves code to `shared/` only for a second consumer). `model/` stays React-free. |
| III. Colocated spec tests | ✅ | Each new file gets `<name>.spec.ts(x)` beside it. Cross-cutting flows (routing, keyboard paths) are tested in `src/app/App.spec.tsx`, next to the component that composes them. Every acceptance scenario maps to an `it(...)`. |
| IV. Green build | ✅ | `npm run verify` before every commit. |
| V. Component-driven UI | ✅ | Error screens use `Button`, `Card` and theme tokens; no hex colors. |
| VI. Accessibility first | ✅ | Error text is `role="alert"`, actions are native buttons, the retry progress is `role="status"`. Keyboard paths are tested. |
| VII. Simplicity & performance | ✅ | No new state library or dependency; the router's own error boundaries are used instead of a custom class boundary. |
| VIII. Spec-driven | ✅ | specify → clarify (defaults recorded in the spec) → plan → tasks → analyze → implement, one commit per task (v3.1.0). |
| IX. Dependency discipline | ✅ | None added. |

**Post-design re-check (after Phase 1)**: still passing. The contract change is additive (`NetworkError`, two mock
controls, one session state).

## Project Structure

### Documentation (this feature)

```text
specs/002-resilience/
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1: session state and error kinds
├── quickstart.md        # Phase 1: how to see each behavior in the browser
├── contracts/
│   └── errors.md        # The error-kind contract the HTTP client (spec 003) must follow
├── checklists/requirements.md
└── tasks.md             # Phase 2
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── routes.tsx                      # + page-level and section-level errorElement
│   ├── routes.spec.tsx                 # new: US2 flows (feature modules replaced with jest.mock)
│   ├── App.spec.tsx                    # + US1 flows, keyboard-only flows (US4)
│   ├── layout/AppLayout.tsx            # sign-out failure toast
│   ├── layout/AppLayout.spec.tsx       # new: picture branch, sign-out failure
│   └── pages/
│       ├── RouteErrorPage.tsx (+spec)  # new: section/page error UI
│       ├── routeError.ts (+spec)       # new: describeRouteError(), isChunkLoadError()
│       └── reload.ts (+spec)           # new: reloadPage()
├── features/auth/
│   ├── components/session-context.ts   # + 'unavailable' state, retry()
│   ├── components/SessionProvider.tsx  # classify start-up failures; retry
│   ├── components/guards.tsx           # render ServerUnavailable
│   └── components/ServerUnavailable.tsx (+spec)  # new
├── features/publish/components/DeliveryStatusProvider.spec.tsx  # new (coverage)
├── shared/api/
│   ├── errors.ts                       # + NetworkError
│   ├── index.ts                        # export it
│   └── mock/runtime.ts, createMockApi.ts  # + failNextNetwork(), setOffline()
└── test/keyboard.ts                    # new: tabTo() helper for keyboard-only specs
```

**Structure Decision**: unchanged single frontend project; changes stay in the slices that own each behavior.

## Complexity Tracking

No violations.
