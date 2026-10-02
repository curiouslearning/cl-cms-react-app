# Test Plan: CMS Resilience

**Feature**: `specs/002-resilience/` | **Branch**: `002-resilience` (stacked on `001-cms-frontend`) | **Date**: 2026-10-02
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` were complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: telling "server unavailable" apart from "signed out" at start-up, the unavailable screen and Retry, and a
  signed-in person losing the server (FR-001 to FR-003).
- US2: section-level and page-level route error boundaries for render crashes and failed code downloads
  (FR-004 to FR-007).
- US3: feedback when signing out fails (FR-008).
- US4: automated keyboard-only checks of the main flows (FR-009).
- `NetworkError` and the mock's outage simulation (`failNextNetwork()`, `setOffline()`).
- Fixes found on the way (T018–T022): flaky spec 001 tests and test timeouts, and focus returning to the opener when
  a dialog closes. QA fixes (T023–T026): malformed session answers, thrown non-errors, double sign-out, housekeeping.

### Out of scope

- **The real HTTP client** (spec 003). It must map a rejected `fetch` to `NetworkError`
  ([contracts/errors.md](./contracts/errors.md)); until then the HTTP mode shows the unavailable screen with the
  placeholder's message.
- **Automatic retrying**, offline mode, error reporting to a monitoring service, and moving focus to the main heading
  after navigation (spec Assumptions).
- **File uploads by keyboard**: the file chooser is the operating system's, which an in-page check can't drive.

## 2. Test Approach

| Level                      | Tooling                                         | Location                                                 |
| -------------------------- | ----------------------------------------------- | -------------------------------------------------------- |
| Behavior (screens, dialogs)| Jest + React Testing Library + user-event       | `*.spec.tsx` beside each target                          |
| App flows                  | `renderApp()` with the mock                     | `src/app/App.spec.tsx`, `src/app/routes.spec.tsx`, `src/app/layout/AppLayout.spec.tsx` |
| Keyboard-only flows        | user-event `tab()` / `keyboard()` + `tabTo()` (`src/test/keyboard.ts`) | `src/app/App.spec.tsx` → "Keyboard-only main flows (US4)", `src/app/routes.spec.tsx` |
| Pure logic                 | Jest                                            | `src/app/pages/routeError.spec.ts`, `src/shared/api/errors.spec.ts` |
| Data seam and mock         | Jest                                            | `src/shared/api/mock/createMockApi.spec.ts`              |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`                      |
| Build                      | Vite production build                           | `npm run build`                                          |
| Manual / exploratory       | Browser + assistive tech (see §5)               | n/a                                                      |

- **Failed code downloads** are simulated in `routes.spec.tsx` by a `jest.mock` factory that throws the Chromium
  dynamic-import error, so the real `React.lazy` import rejects as it does in a browser.
- **Render crashes** replace a section with a component that throws while a flag is set, so "Try again" can be shown
  to recover.
- **Polling** uses Jest fake timers (`DeliveryStatusProvider.spec.tsx`).

**Environments**: Node 22.23, jsdom through `src/test/jsdom-environment.cjs` (automated). No manual browser pass was
run for this feature (§5).

## 3. Traceability Matrix

Spec file paths are relative to `src/`. Every scenario passes.

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1 Server unreachable → unavailable message, reason, Retry; no sign-in or section | `app/App.spec.tsx` → "shows the unavailable message, not sign-in or any section, when the server cannot be reached"; `features/auth/components/guards.spec.tsx` → "shows the server-unavailable screen, not sign-in, when the session cannot be checked", "shows the server-unavailable screen instead of the form when the session cannot be checked"; `ServerUnavailable.spec.tsx` → "explains that the server cannot be reached, with the reason as an alert" | `features/auth/components/ServerUnavailable.tsx`, `guards.tsx`, `SessionProvider.tsx` | ✅ |
| US1 | 2 Server error at start-up → unavailable, not sign-in | `app/App.spec.tsx` → "shows the unavailable message when the server answers with an error at start-up"; `SessionProvider.spec.tsx` → "is unavailable when the server answers with an error", "is unavailable for any other unexpected failure" | `SessionProvider.tsx` | ✅ |
| US1 | 3 Retry with a session → requested section | `app/App.spec.tsx` → "continues to the requested section on retry when the server is back and I have a session"; `SessionProvider.spec.tsx` → "checks again on retry and continues when the server is back" | `SessionProvider.tsx`, `guards.tsx` | ✅ |
| US1 | 4 Retry without a session → sign-in, then the requested address | `app/App.spec.tsx` → "goes to sign-in on retry when I have no session, then on to the requested section" | `guards.tsx` | ✅ |
| US1 | 5 Retry still failing → message stays; checking state meanwhile | `app/App.spec.tsx` → "keeps the unavailable message when the retry fails too"; `SessionProvider.spec.tsx` → "stays unavailable with the latest reason when the retry fails too", "shows the retry in progress and ignores a second retry meanwhile"; `ServerUnavailable.spec.tsx` → "says it is checking again while a retry runs" | `SessionProvider.tsx`, `ServerUnavailable.tsx` | ✅ |
| US1 | 6 "Nobody signed in" → sign-in as before | `app/App.spec.tsx` → "shows sign-in as before when the server says nobody is signed in"; `SessionProvider.spec.tsx` → "is signed out when there is no session", "is signed out, without the expired notice, when the server says the session ended" | `SessionProvider.tsx` | ✅ |
| US1 | 7 Signed in, server goes away → section shows it; still signed in | `app/App.spec.tsx` → "keeps me signed in and shows the connection problem in the section when the server goes away" | `shared/api/errors.ts`, pages' `LoadState` | ✅ |
| US2 | 1 Code can't be downloaded → shell kept, explanation, Reload page | `app/routes.spec.tsx` → "keeps the header and navigation when a section cannot be downloaded, offering a reload"; `app/pages/RouteErrorPage.spec.tsx` → "explains a section whose code could not be downloaded and offers only a reload"; `routeError.spec.ts` → "recognises a failed code download from %s" | `app/routes.tsx`, `app/pages/RouteErrorPage.tsx`, `routeError.ts` | ✅ |
| US2 | 2 Render crash → shell kept, message, Try again + Reload page | `app/routes.spec.tsx` → "keeps the header and navigation when a section crashes, with its message, Try again and Reload page"; `RouteErrorPage.spec.tsx` → "shows the message of a section that crashed, with Try again and Reload page" | `RouteErrorPage.tsx` | ✅ |
| US2 | 3 Try again after the cause is gone → section shown, no reload | `app/routes.spec.tsx` → "shows the section normally on Try again once the cause has gone away"; `RouteErrorPage.spec.tsx` → "renders the section again on Try again, at the same address, without a reload" | `RouteErrorPage.tsx` | ✅ |
| US2 | 4 Choose another section → shown normally | `app/routes.spec.tsx` → "shows another section normally when I choose it in the navigation" | `app/routes.tsx` | ✅ |
| US2 | 5 Failure outside any section → full-page message, Reload page | `app/routes.spec.tsx` → "shows a full-page message with Reload page for a failure outside any section"; `RouteErrorPage.spec.tsx` → "replaces the whole page for a failure outside any section, offering a reload", "names the whole CMS when its code fails to download outside any section" | `app/routes.tsx`, `RouteErrorPage.tsx` | ✅ |
| US2 | 6 Announced as an alert; actions keyboard-usable | Every US2 test above queries the message by `role="alert"`; `app/routes.spec.tsx` → "offers its actions to the keyboard (US4 scenario 7)". Screen-reader output itself: manual (§5) | `RouteErrorPage.tsx` | ✅ (automated part) |
| US3 | 1 Sign-out fails → "Couldn't sign out: <reason>", still signed in on the same page | `app/layout/AppLayout.spec.tsx` → "says signing out failed, with the reason, and keeps me signed in on the same page"; "announces the failure in the polite live region (SC-003)" | `app/layout/AppLayout.tsx` | ✅ |
| US3 | 2 Sign out again and it works → sign-in | `AppLayout.spec.tsx` → "signs out when I try again and it works" | `AppLayout.tsx` | ✅ |
| US3 | 3 Session already ended → expired notice, no failure message | `AppLayout.spec.tsx` → "returns to sign-in with the expired notice, and no failure message, when the session already ended" | `AppLayout.tsx` | ✅ |
| US4 | 1 Sign in with Tab + Enter | `app/App.spec.tsx` → "signs in with the keyboard" | `features/auth/components/SignInPage.tsx` | ✅ |
| US4 | 2 Navigate sections with the keyboard; current page marked | `app/App.spec.tsx` → "moves between sections with the keyboard and marks the current one" | `app/layout/SideNav.tsx` | ✅ |
| US4 | 3 Add a language with the keyboard | `app/App.spec.tsx` → "adds a language with the keyboard" | `features/languages/components/LanguageForm.tsx` | ✅ |
| US4 | 4 Delete via the confirmation: focus inside, Escape cancels, keyboard confirm deletes | `app/App.spec.tsx` → "deletes a language through its confirmation dialog with the keyboard"; `shared/ui/confirm.spec.tsx` → "returns focus to the control that asked when %s", "returns focus to the control that asked after confirming" | `LanguagesPage.tsx`, `shared/ui/confirm.tsx` | ✅ |
| US4 | 5 Create an MCP token, token dialog takes focus, close it, focus back on the page | `app/App.spec.tsx` → "creates an MCP token and dismisses the token dialog with the keyboard"; `shared/ui/dialog.spec.tsx` → "returns focus to the control that opened it when closed with %s" | `features/tokens/components/TokensPage.tsx`, `shared/ui/dialog.tsx` | ✅ |
| US4 | 6 Sign out with the keyboard | `app/App.spec.tsx` → "signs out with the keyboard" | `app/layout/AppLayout.tsx` | ✅ |
| US4 | 7 Error screens' actions reachable and usable with the keyboard | `app/App.spec.tsx` → "retries from the server-unavailable screen with the keyboard"; `app/routes.spec.tsx` → "offers its actions to the keyboard (US4 scenario 7)" | `ServerUnavailable.tsx`, `RouteErrorPage.tsx` | ✅ |

Functional requirements without a scenario of their own:

| Requirement | Covered by | Status |
| ----------- | ---------- | ------ |
| FR-003 Network failure is its own kind; mock simulates one call and every call | `shared/api/errors.spec.ts` → "reports an unreachable server as a NetworkError without a status (FR-003)"; `shared/api/mock/createMockApi.spec.ts` → "simulates one unanswered request (FR-003)", "simulates an unreachable server until it is back, before any session check (FR-003)" | ✅ |
| FR-010 No role gains or loses a capability; no address changes | The full spec 001 suite (routes, guards, role gates) still passes unchanged | ✅ |
| SC-005 Coverage of app shell branches and delivery polling ≥ 80% | §6: `src/app` branches 97.1%, `DeliveryStatusProvider` 100% (`DeliveryStatusProvider.spec.tsx`) | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Retry while the server is still down → message stays with the latest reason | `SessionProvider.spec.tsx` → "stays unavailable with the latest reason when the retry fails too" | ✅ |
| Server gone while signed in → sections show it; banner keeps retrying | `app/App.spec.tsx` → "keeps me signed in and shows the connection problem in the section when the server goes away"; `DeliveryStatusProvider.spec.tsx` → "reports a failed status check and retries after ERROR_RETRY_MS (edge case: the server goes away)" | ✅ |
| 401 at start-up → signed out without the expired notice | `SessionProvider.spec.tsx` → "is signed out, without the expired notice, when the server says the session ended" | ✅ |
| Section crashes again after Try again → message again | `RouteErrorPage.spec.tsx` → "shows the error again when Try again fails the same way" | ✅ |
| Chunk failure messages of Chromium, Firefox, Safari, Vite, webpack, `ChunkLoadError` | `routeError.spec.ts` → "recognises a failed code download from %s", "recognises an error named ChunkLoadError" | ✅ |
| Sign-out fails because the server is unreachable → message names the connection | `AppLayout.spec.tsx` → "says signing out failed, with the reason, and keeps me signed in on the same page" | ✅ |
| A non-error value thrown → "Something went wrong" | `routeError.spec.ts` → "falls back to a generic message for values that are not errors" | ✅ |
| Dialog opener removed before close (e.g. its row deleted) → no focus error | `dialog.spec.tsx` → "leaves focus alone when the opener has been removed" | ✅ |
| Malformed session answer (`null`, `{}`), raw `TypeError`, rejection with `undefined` → unavailable (T023) | `SessionProvider.spec.tsx` → "is unavailable, not signed out or stuck loading, when the answer is %s", "is unavailable when the request itself fails with a raw TypeError", "is unavailable when the check rejects with nothing at all"; `sessionInfo.spec.ts` → "rejects %s" | ✅ |
| A thrown string → "Something went wrong" (T024) | `routeError.spec.ts` → "falls back to a generic message for values that are not errors" | ✅ |
| Sign out pressed repeatedly → one request (T025) | `AppLayout.spec.tsx` → "sends one sign-out request however many times I press while it is in flight" | ✅ |
| Polling results arriving after unmount are ignored | `DeliveryStatusProvider.spec.tsx` → "ignores %s that arrives after it is unmounted, and stops polling" | ✅ |

## 5. Manual & Exploratory Checklist

Not run for this feature; the automated checks above ran in jsdom only.

- [ ] Keyboard-only walkthrough in a real browser, to confirm visible focus rings on the new screens and that focus
  returns to the opener after each dialog (jsdom has no layout, so focus styles can't be checked automatically)
- [ ] Screen reader (NVDA / VoiceOver): the unavailable screen's reason and the route error messages are announced
  as alerts; "Checking again…" is announced politely; the sign-out failure toast is announced
- [ ] Failed chunk download in a real build: `npm run build && npm run preview`, delete one `dist/assets/<section>-*.js`,
  open that section, and check the message and that Reload page recovers once the file is back (quickstart.md)
- [ ] `VITE_API_MODE=http npm run dev`: the unavailable screen shows the placeholder client's message, and Retry
  re-checks
- [ ] Color contrast of the destructive alert box on the unavailable screen (light and dark themes)
- [ ] Cross-browser: confirm the Firefox and Safari dynamic-import messages are recognised (`routeError.ts`)

## 6. Results

### Latest `npm run verify`

Refreshed after the QA fixes (T023–T026). The figures first recorded at T015 were taken before T022 and the QA fixes:
327 tests in 46 files, entry chunk 139.9 kB gzip, coverage 93.47% / 85.14% / 96.00% / 95.81%.

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, 0 warnings (also with `--deny-warnings`) |
| typecheck   | ✅      | `tsc -b`, strict, tests included |
| test        | ✅ 342/342 tests in 47 spec files passed | no skipped or focused tests; about 18 s on an idle machine |
| build       | ✅ entry chunk 140.2 kB gzip (budget 150 kB, was 138.8 kB before spec 002); section chunks 1.6–6.4 kB gzip; CSS 7.0 kB gzip | |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/app/` | 95.2% | 97.5% (was 50.0%) | 94.3% | 96.7% |
| `src/features/auth/` | 93.8% | 91.4% | 100.0% | 96.2% |
| `src/features/inventory/` | 94.4% | 81.9% | 96.7% | 94.3% |
| `src/features/languages/` | 97.6% | 96.3% | 100.0% | 98.6% |
| `src/features/manifests/` | 92.1% | 87.1% | 92.0% | 95.0% |
| `src/features/preview/` | 91.6% | 91.6% | 100.0% | 94.4% |
| `src/features/publish/` | 91.6% | 77.8% (was 76.1%) | 95.7% | 91.3% |
| — `DeliveryStatusProvider.tsx` + `delivery-context.ts` | 100.0% | 100.0% (was 50.0%) | 100.0% | 100.0% |
| `src/features/tokens/` | 89.5% | 83.3% | 83.9% | 93.8% |
| `src/features/upload/` | 94.2% | 89.1% | 93.9% | 98.3% |
| `src/features/users/` | 94.7% | 75.0% | 100.0% | 96.2% |
| `src/shared/api/` | 93.2% | 82.2% | 97.7% | 96.3% |
| `src/shared/hooks/` | 100.0% | 85.7% | 100.0% | 100.0% |
| `src/shared/lib/` | 100.0% | 95.5% | 100.0% | 100.0% |
| `src/shared/ui/` | 98.1% | 91.3% | 98.2% | 99.0% |
| **Total** | 93.59% | 85.40% | 96.01% | 95.86% |

The remaining `src/app/` gaps are the unreachable `never` branch in `RouteErrorPage.tsx` and lazy page factories that
the tests replace with mocks. The publish feature's branch figure is held down by `PublishPage.tsx`, which this feature
did not touch.

## 7. Known Gaps & Risks

- **Real-browser behavior is unverified** (§5). The keyboard checks prove focus order and key handling in jsdom, not
  visible focus styles or screen-reader output.
- **Chunk-error detection relies on engine messages.** Browsers have no standard error type for a failed dynamic
  import. An unrecognised message falls back to the render-crash screen, which still offers "Reload page", so the
  person is never stranded.
- **The real client must cooperate.** The unavailable-vs-signed-out split only works if the HTTP client (spec 003)
  throws `NetworkError` for a rejected `fetch` and the API answers the session check with 200 and no user when nobody
  is signed in. Both are in [contracts/errors.md](./contracts/errors.md) and were sent to the API contract review.
- **Unexpected 4xx answers at start-up count as "unavailable"** (spec Clarifications). If the API ever answers 403 for
  "not on the allowlist", that would need its own screen.
- **No automatic retry.** The unavailable screen waits for Retry.
- **Test timing.** Testing Library's wait is now 5 s (T018) and Jest's test timeout 15 s (T022), because role queries
  over large tables are slow when every worker is busy. QA measured the suite at 22–24 s, and about 35 s under load
  (18 s here on an idle machine). If it grows, splitting the slowest page specs or limiting workers is the next step.
- **Branch is stacked on `001-cms-frontend`**, which is not merged to `main` yet.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) for Miguel Felipe G Calo | 2026-10-02 | Ready for review |
| Reviewer  |      |      |          |
