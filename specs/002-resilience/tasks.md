---
description: "Task list for CMS resilience"
---

# Tasks: CMS Resilience

**Input**: Design documents from `specs/002-resilience/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/errors.md](./contracts/errors.md)

**Tests**: required by Constitution III. Each task writes its colocated `*.spec.ts(x)` cases **first**, runs them red,
then implements until they're green. Test and code ship in the same commit, so every commit passes `npm run verify`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task serves (US1–US4)

---

## Phase 1: Foundational (blocks US1)

- [X] T001 [P] `NetworkError` (extends `ApiError`, `status: null`, default message "Can't reach the CMS server. Check
  your connection and try again.", optional `cause`) in `src/shared/api/errors.ts`, exported from
  `src/shared/api/index.ts`, with cases in `errors.spec.ts`
- [X] T002 Mock network simulation: `failNextNetwork()` and `setOffline(offline)` in
  `src/shared/api/mock/runtime.ts`, exposed on `MockControls` in `createMockApi.ts`, with cases in
  `createMockApi.spec.ts` (one-shot, persistent, checked before the session check)

---

## Phase 2: User Story 1 - Server unavailable vs signed out (P1) 🎯 MVP

- [X] T003 [US1] `unavailable` session state and `retry()`: `session-context.ts` and `SessionProvider.tsx` classify
  start-up failures (data-model.md), with cases in `SessionProvider.spec.tsx` (no user → signed out; 401 → signed out
  without the notice; network/5xx/other → unavailable; retry success/failure; retry is ignored while retrying). The
  guards' exhaustive checks get an interim arm that shows the reason as an alert, replaced by T004
- [X] T004 [US1] `ServerUnavailable` screen in `src/features/auth/components/ServerUnavailable.tsx` (heading, reason
  as `role="alert"`, Retry, "Checking again…" status) rendered by `RequireSession` and `RedirectIfSignedIn` in
  `guards.tsx`, with `ServerUnavailable.spec.tsx`, `guards.spec.tsx` cases, and `App.spec.tsx` flows for US1
  scenarios 1–7

---

## Phase 3: User Story 2 - Section error boundaries (P1)

- [X] T005 [P] [US2] `describeRouteError()` / `isChunkLoadError()` in `src/app/pages/routeError.ts` and
  `reloadPage()` in `src/app/pages/reload.ts`, with `routeError.spec.ts` and `reload.spec.ts`
- [X] T006 [US2] `RouteErrorPage` (`variant: 'section' | 'page'`) in `src/app/pages/RouteErrorPage.tsx`: chunk →
  explanation + "Reload page"; render → message + "Try again" (same-location replace navigation) + "Reload page";
  `role="alert"`; with `RouteErrorPage.spec.tsx`
- [X] T007 [US2] Wire the page-level and section-level `errorElement`s in `src/app/routes.tsx`, with
  `src/app/routes.spec.tsx` flows for US2 scenarios 1–5 (a failed section import, a crashing section, Try again,
  navigating away, a failure outside any section). They live in their own spec file because they replace feature
  modules with `jest.mock`, which would affect every other app flow

---

## Phase 4: User Story 3 - Sign-out failure feedback (P2)

- [X] T008 [US3] `AppLayout.tsx`: catch a failed sign-out and show the error toast "Couldn't sign out: <reason>"
  (skipped for `SessionExpiredError`), with `AppLayout.spec.tsx` (US3 scenarios 1–3)

---

## Phase 5: User Story 4 - Keyboard-only main flows (P2)

- [X] T009 [US4] `tabTo()` helper in `src/test/keyboard.ts`, and `App.spec.tsx` keyboard flows for sign-in,
  section navigation and sign-out (US4 scenarios 1, 2, 6)
- [X] T010 [US4] `App.spec.tsx` keyboard flows for adding a language and deleting one through its confirmation
  dialog (US4 scenarios 3, 4)
- [X] T011 [US4] `App.spec.tsx` keyboard flows for creating an MCP token and dismissing the token dialog, and for
  Retry on the unavailable screen; the section error screen's actions are checked in `routes.spec.tsx`, which
  already replaces a section with a crashing one (US4 scenarios 5, 7)

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T012 [P] `DeliveryStatusProvider.spec.tsx`: error then retry after `ERROR_RETRY_MS`, results ignored after
  unmount, `refresh()` refetches, `useDelivery` outside the provider throws (coverage, SC-005)
- [X] T013 [P] `src/app` branch coverage: the header picture in `AppLayout.spec.tsx` and `reloadPage()`'s default
  target in `reload.spec.ts` (`renderApp`'s default address is already exercised by T009) (SC-005)
- [X] T014 [P] Docs: `README.md` (new mock controls, error screens) and the "Errors" rules in
  `specs/001-cms-frontend/contracts/cms-api.md` (network failures → `NetworkError`, link to
  `contracts/errors.md`)
- [X] T015 Run `npm run verify` and `npm run test:coverage`; all gates green, numbers recorded for the test plan
- [X] T016 Update `CHANGELOG.md` under `[Unreleased]`
- [X] T017 Generate `specs/002-resilience/test-plan.md` from `.specify/templates/test-plan-template.md` (final task)

### Added during implementation

- [X] T018 Fix the spec 001 tests that time out under `npm run verify` load (001 T016, T023–T025): `findByRole`
  on large tables exceeds Testing Library's 1 s default wait, so raise `asyncUtilTimeout` to 5 s in
  `src/test/setup.ts`. Done before T002, because the flake blocked a green gate.
- [X] T019 Fix the spec 001 T023 test "creates a language manifest, filling the names from the language": after
  saving, the editor re-mounts at `/manifests/:id`, and `findByRole` could return the old card just before it was
  removed. Re-query inside `waitFor` in `ManifestEditorPage.spec.tsx`. Done before T004, because it failed the gate.
- [X] T020 Fix spec 001 T009: after a confirmation dialog closes (confirm, Cancel or Escape), focus went to the page
  body instead of back to the control that opened it, so keyboard users lost their place (WCAG 2.4.3). Found by
  T010's keyboard check. `ConfirmProvider` (`src/shared/ui/confirm.tsx`) remembers the focused element when
  `confirm()` is called and restores it on close, with cases in `confirm.spec.tsx`. Done before T010.
- [X] T021 Fix spec 001 T020, T032 and T035: the version-notes, token and preview dialogs are opened from code, so on
  close focus fell to the page body, like T020's confirmations. Found by T011's keyboard check. The shared
  `DialogContent` (`src/shared/ui/dialog.tsx`) remembers the focused element as it opens and restores it on close
  (unless it's gone or the caller handles focus), with `dialog.spec.tsx`. Done before T011.
- [X] T022 Fix T018: it raised Testing Library's wait to 5 s, which equals Jest's default 5 s test timeout, so a slow
  test still timed out before its query could finish (seen in `NotesDialog.spec.tsx` and `LanguageForm.spec.tsx`
  under `npm run verify`). Set `testTimeout: 15000` in `jest.config.js`. Done before T017.

### Added after QA (PASS WITH ISSUES, 2026-10-02)

- [X] T023 Fix T003: a session answer that isn't a valid session (`null`, `{}`) left the state stuck at loading (with
  an unhandled rejection) or showed sign-in. `SessionProvider` now checks the answer with `readSessionInfo()`
  (`features/auth/model/sessionInfo.ts`) inside one try/catch, so a malformed answer, a raw `TypeError` and a
  rejection with `undefined` all end as unavailable. Cases in `sessionInfo.spec.ts` and `SessionProvider.spec.tsx`;
  `contracts/errors.md` gains the "malformed 2xx → ApiError" row
- [X] T024 Fix T005: a thrown string (`throw 'oops'`) showed "oops", but the spec's edge case says anything that
  isn't an error object shows "Something went wrong". `describeRouteError()` now shows only an `Error`'s message, with
  cases in `routeError.spec.ts`
- [X] T025 Fix T008: pressing Sign out twice sent two requests. `AppLayout` ignores presses while sign-out is in
  flight (`aria-disabled`, so keyboard focus stays on the button). `AppLayout.spec.tsx` adds that case and checks that
  the failure toast lands in the polite `role="status"` live region (SC-003)
- [X] T026 Housekeeping after QA: join the `### Changed` list in `CHANGELOG.md` and add the line for the
  `.specify` settings chore; drop the per-test 15 s timeouts in `App.spec.tsx` and `routes.spec.tsx` that T022's
  global `testTimeout` made redundant; in `test-plan.md`, correct the suite time, note that the first §6 figures were
  taken at T015 (before T022), and refresh §6

> Constitution v3.1.0: each task is exactly **one commit** (`<type>(resilience): <TaskID> <summary>`). A defect found
> in a committed task becomes a new task appended here, with its own commit.

---

## Dependencies & Execution Order

- T001 → T002 → T003 → T004 (US1).
- T005 → T006 → T007 (US2). US2 does not depend on US1.
- T008 (US3) depends only on the existing layout.
- T009 → T010 → T011 (US4). T011's error-screen checks need T004 and T007.
- Polish last. T015 → T016 → T017; T017 is the final task.
- T018–T022 were added during implementation as fixes (constitution v3.1.0) and were done before the task that
  found them: T018 and T019 before T002/T004, T020 before T010, T021 before T011, T022 before T017.

## Parallel Opportunities

- T001 and T005 touch separate files; T012, T013 and T014 are independent.

## Implementation Strategy

MVP = Phases 1–2 (no more misleading sign-in screen). Then US2, US3, US4, then polish. The suite stays green at every
commit.
