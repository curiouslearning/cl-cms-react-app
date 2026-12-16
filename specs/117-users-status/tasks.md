---

description: "Tasks for spec 117, the Users page's active and deactivated users (React)"
---

# Tasks: Users page, active and deactivated users (Git Issue #117)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `117-users-status` from `origin/develop` (`e182484`); the API half of #117 (the API's
`specs/117-users-status`, `GET /api/users?status=all` and `status`, `deactivatedAt` on `User`), in its own pull request.

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run on the tree before the
task and seen failing, then pass on the task's tree.

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(117-users-status): <TaskID> <summary>`,
  body `Spec: specs/117-users-status/tasks.md#<TaskID>`, then the `Co-Authored-By` trailer.
- Fast mode: each task commit runs typecheck, lint and the spec files for the files it touches, and says so in a
  `Gates (fast mode): …` body line. One full `CI=true npm run verify` runs at the end of the branch, before the
  documents' counts are written.

## Phase 1: Foundational (client and mock)

- [X] T001 [US1, US2] Client types, decoder, mock records and contract: `UserStatus` and `AllowedUser.status`,
  `deactivatedAt` in `src/shared/api/types.ts`; the `allowedUser` decoder in `src/shared/api/http/dto.ts` (absent →
  `active`, null); the mock's users carry both (`db.ts`, `seed.ts`, `curation.ts`: a deactivation keeps the time, a
  re-add makes the user active again; one deactivated user seeded); `userJson` and a new `deactivatedUserJson` in
  `src/test/contractFixtures.ts` and the snapshot `src/test/contract/openapi-schemas.json` refreshed from the API
  branch. Who is listed does not change yet. Specs first: `http/dto.spec.ts`, `http/users.spec.ts`,
  `src/test/contractFixtures.spec.ts`.

## Phase 2: User Stories 1 and 2 - Status on each row, Reactivate (P1)

- [X] T002 [US1, US2] Every user listed, on the page: `list()` reads `GET /api/users?status=all`
  (`src/shared/api/http/users.ts`) and the mock lists active and deactivated users by email (`curation.ts`);
  `src/features/users/components/UsersPage.tsx`: a "Status" column (green "Active", grey
  "Deactivated" with the local time), card "All users", the "Add user" note, a deactivated row's role as text and its
  "Reactivate" (re-add with the row's role and note; "Reactivating…"; toast "Reactivated"; one change at a time across
  Deactivate and Reactivate; focus to "All users" after). Specs first in `http/users.spec.ts`, `mock/curation.spec.ts`
  and `UsersPage.spec.tsx`, with a jest-axe check with a deactivated row. (One task, because listing deactivated users
  without the status column and Reactivate would offer Deactivate on rows the API answers 404 for.)

- [X] T009 Fix T001: no issue number that reads as a hex colour in source files. `styling.spec.ts` refuses
  `#` followed by three to eight hex digits after a space or a quote, and " #117" is one; the T001 files say
  "Git Issue 117" instead (`contractFixtures.ts`, `types.ts`, `db.ts`, `seed.ts`, `dto.ts`, `dto.spec.ts`).

## Phase 3: Documents (one commit each)

- [X] T003 PRD: R-03's row says the page lists deactivated users and reactivates them, trace targets, version, change
  log, in `docs/specs/PRD.md`.
- [X] T004 DEVSPEC: section 23 (the list with `status=all`, the fields and their absence, Reactivate) and the mock,
  in `docs/specs/DEVSPEC.md`.
- [X] T005 UISPEC: S29 (status column, "All users", the note, Reactivate, acceptance criteria), in
  `docs/specs/UISPEC.md`.
- [X] T006 TESTSPEC: section 29's count and cases, the R-03 row, inventory counts and the end-of-branch gate numbers,
  in `docs/specs/TESTSPEC.md`.
- [X] T007 CHANGELOG: the change under `## [Unreleased]`, in `CHANGELOG.md`.
- [X] T008 Test plan: `specs/117-users-status/test-plan.md` from `.specify/templates/test-plan-template.md` with the
  traceability matrix and the gate results.

## Phase 4: Independent review of #39 (one commit each)

- [X] T010 Fix T002: hold the one-at-a-time guard until the list has reloaded. `reactivate` and
  `confirmAndDeactivate` in `UsersPage.tsx` await `result.reload()` inside the `try`, so a second press before the
  GET settles sends nothing (was: a second add, 409 after "Reactivated", or a second removal, 404). Specs first in
  `UsersPage.spec.tsx`: the list held open after a successful add, and after a successful removal.
- [X] T011 Fix T002: a stale row is no dead end. When Reactivate answers 409 (another admin already reactivated
  the user) or Deactivate answers 404 (already deactivated), `UsersPage.tsx` shows the error and reloads the list, so
  the row shows the user's current status and the action that fits; any other failure leaves the row as it was, with
  no reload. Specs first in `UsersPage.spec.tsx`: the 409, the 404, and a 500-like failure with no reload.
- [X] T012 Fix T002: Reactivate asks for confirmation (George's decision, 16 Dec 2026: always confirm), and focus
  returns to the row. `UsersPage.tsx` asks with the shared confirm dialog: title `Reactivate user "<email>"?`, body
  "They will be able to sign in again as <Role>.", a non-destructive "Reactivate" and "Cancel". After a successful
  reactivation or deactivation focus goes to that row's action button once the list has reloaded (was: the "All
  users" heading); a cancelled confirmation returns focus to the button that opened it. The Clarifications answer,
  US1/US2, FR-004 to FR-006 and SC-002 in `spec.md` record the decision. Specs first in `UsersPage.spec.tsx`: the
  dialog, cancel (both actions), the focus after each, and a jest-axe check with the dialog open.
- [X] T013 Fix T002: a deactivated row without a deactivation time shows no empty `<time>`. The decoder in
  `src/shared/api/http/dto.ts` allows `deactivatedAt` to be absent or null; `UsersPage.tsx` renders the time only when
  it is set. Spec first in `UsersPage.spec.tsx`: a deactivated user with `deactivatedAt` null.
- [X] T014 Fix T004 and T005: say what a reactivation changes. It is a re-add: against the API (and the mock) "Added
  by" becomes the reactivating admin, the creation time is reset and the earlier deactivation time is cleared. One
  sentence in `docs/specs/UISPEC.md` S29 and one in `docs/specs/DEVSPEC.md` section 23; their change-log lines for
  this branch say so. The dialog's body stays as decided (T012).
- [X] T015 UISPEC after the review: S29 (Reactivate's confirmation, focus to the row's action, the guard until the
  list has reloaded, a stale row reloads the list, the time only when known), AC9, AC10, the focus rule in the
  accessibility section and the branch's change-log line, in `docs/specs/UISPEC.md` (still v0.17).
- [X] T016 DEVSPEC after the review: section 23 (Reactivate's confirmation, the guard until the reload, the 409 and
  404 reload, the time only when set, focus to the row's action) and the branch's change-log line, in
  `docs/specs/DEVSPEC.md` (still v0.22). The PRD is not affected: R-03's row stays true.
- [X] T017 TESTSPEC after the review: section 29's count (28 blocks) and cases, the inventory counts (1210 feature
  blocks, 2400 in all, 161 `it.each`), section 7's verify run at `7f69bf2` and the branch's change-log line, in
  `docs/specs/TESTSPEC.md` (still v0.22).
- [X] T018 CHANGELOG after the review: the entry under `## [Unreleased]` says Reactivate confirms, "Added by" changes,
  focus returns to the row, the guard until the reload and the refresh of a stale row, in `CHANGELOG.md`.
- [X] T019 Test plan after the review: the traceability rows (confirmation, cancel, focus, the guard until the
  reload), the new edge cases (409, 404, other failures, no time), the browser check after the review and the verify
  run at `7f69bf2`, in `specs/117-users-status/test-plan.md`.

## Phase 5: Second independent review of #39 (one commit each)

- [X] T020 Fix T012: focus moves to the row's action once. `UsersPage.tsx` consumes `changed` once (a ref keeps the change already focused), so a later
  failed reload and "Try again" do not pull focus back to the button of the user changed earlier. Spec first in
  `UsersPage.spec.tsx`: deactivate, a failing reload, "Try again", focus not on that row's button.
- [X] T021 Fix T012: focus moves to the row's action only if the admin has not moved on. When the list lands,
  `UsersPage.tsx` focuses the row's button only if `document.activeElement` is the body or that button, so an admin
  typing in "Add user" while a slow reload runs keeps their place. Spec first in `UsersPage.spec.tsx`: the reload
  held, typing in the email field, focus still there once the row has changed.
- [X] T022 Fix T011: the stale status per action, as UISPEC S29 and DEVSPEC section 23 say. `reloadIfStale` in
  `UsersPage.tsx` takes the status that means "changed elsewhere" for its action: 409 for Reactivate, 404 for
  Deactivate (was: either status for either action). The specs stay as written. Specs first in `UsersPage.spec.tsx`:
  a 404 on Reactivate and a 409 on Deactivate show the error and do not reload.
- [X] T023 Fix T011's specs: the 409 and 404 cases in `UsersPage.spec.tsx` also check that the swapped button has
  focus and that the row actions are no longer `aria-disabled` once the list has reloaded. No code change (they pass
  on T022's tree).
- [X] T024 Fix T010's specs: no real sleeps. The two "sends nothing more until the list has reloaded" cases in
  `UsersPage.spec.tsx` assert that the pressed button (and, after a reactivation, the other row's) is
  `aria-disabled` before pressing it, in place of a 50 ms wait, and wait for the confirmation to finish closing first,
  so no "not wrapped in act" warning prints. No code change.
- [X] T025 DEVSPEC: one sentence in section 23 that a list reload that never answers keeps the row actions disabled
  until the page is left (the HTTP client has no timeout), in `docs/specs/DEVSPEC.md` (still v0.22; the branch's
  change-log line stays as it is and true). No code change.
- [X] T026 TESTSPEC after the second review: section 29's count (31 blocks) and cases, the inventory counts (1213
  feature blocks, 2403 in all, 162 `it.each`), section 7's verify run at `505a62a` and the branch's change-log line,
  in `docs/specs/TESTSPEC.md` (still v0.22).
- [X] T027 Test plan after the second review: the traceability row for focus (once, and only if the admin has not
  moved on), the edge cases (the swapped button focused after a 409 or 404, the other action's status not reloading)
  and the verify run at `505a62a`, in `specs/117-users-status/test-plan.md`.

- [X] T028 Fix T024's scope: the last real sleep. "does not ask again or send a second deactivation while one is in
  flight" in `UsersPage.spec.tsx` asserts that the pressed button is `aria-disabled` before pressing it again, in place
  of a 50 ms wait. No code change.
- [X] T029 DEVSPEC: section 23 says focus moves to the row's action once per change, and only if focus is on the body
  or that row's own button (T020, T021), in `docs/specs/DEVSPEC.md` (still v0.22; the branch's change-log line says so).
- [X] T030 UISPEC: S29 and the focus rule in the accessibility section say focus moves to the row's action once per
  change, and only if focus is on the body or still on that button, in `docs/specs/UISPEC.md` (still v0.17; the
  branch's change-log line says so).

## Dependencies

T001 before T002; T003 to T008 after T002 (T006 and T008 after the full verify). T010 onwards after T009, in order.
T020 onwards after T019, in order (T026 and T027 after the full verify).
