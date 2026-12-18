# Test Plan: Users page, active and deactivated users

**Feature**: `specs/117-users-status/` | **Branch**: `117-users-status` | **Date**: 2026-12-16
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: every user listed, active and deactivated, with the status in words and, for a deactivated user, the time; a
  deactivated row's role as text and its "Reactivate".
- US2: "Reactivate" brings back the same account with the row's role and note; one change at a time; a failure.
- The client (`users.list()` with `status=all`, the `status` and `deactivatedAt` fields, their absence) and the mock.

### Out of scope

- The API (`GET /api/users?status=…`, the API's `specs/117-users-status`, its own pull request): its tests are in the
  API repo.
- A filter or search on the page, and who deactivated a user (spec.md, Clarifications).

## 2. Test Approach

| Level                 | Tooling                                               | Location                                                   |
| --------------------- | ----------------------------------------------------- | ---------------------------------------------------------- |
| Behavior (page)       | Jest + React Testing Library + user-event + jest-axe  | `src/features/users/components/UsersPage.spec.tsx`         |
| Client and mock       | Jest with `fakeFetch`; the mock API                   | `src/shared/api/http/users.spec.ts`, `http/dto.spec.ts`, `mock/curation.spec.ts` |
| Contract              | The fixtures checked against the API's `User` schema  | `src/test/contractFixtures.spec.ts`                        |
| Whole-app a11y        | Jest over the whole app                               | `src/app/a11y.spec.tsx` (`/users`, the confirmation)       |
| Static analysis       | `tsc -b` (strict), oxlint, the source rules           | `npm run typecheck`, `npm run lint`, `styling.spec.ts`     |
| Build                 | Vite production build, size budget                    | `npm run build`, `npm run size`                            |
| Manual / exploratory  | The mock in a browser (see §5)                        | Vite dev server on port 5799                               |

**Environments**: Node 22 on the host (macOS), jsdom (automated); Chromium in the Claude Code browser pane (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then) | Spec file → test name | Target file | Status |
| ----- | -------------------------------------- | --------------------- | ----------- | ------ |
| US1 | Every user listed; each row "Active" or "Deactivated", a deactivated one with its time | `UsersPage.spec.tsx` → "lists deactivated users with their status in words and when, and their role as text (Git Issue 117, US1)"; "shows the columns Email, Status, Role, Note, Added by and the actions" | `UsersPage.tsx` | ✅ Pass |
| US1 | A deactivation leaves the user listed as "Deactivated", focus on the row's "Reactivate" | "deactivates a user after confirmation (spec 047, US1)"; "returns focus to the row's action once a user is deactivated …" | `UsersPage.tsx` | ✅ Pass |
| US1 | A deactivated row: role as text, "Reactivate" instead of "Deactivate" | "lists deactivated users with their status …" | `UsersPage.tsx` | ✅ Pass |
| US2 | "Reactivate" asks (title, body with the role); confirmed → "Reactivated", the row "Active", same id, role and note; focus on the row's "Deactivate" | "reactivates a deactivated user from the row, with the same account, role and note (Git Issue 117, US2)" | `UsersPage.tsx` | ✅ Pass |
| US1, US2 | Focus moves to the row's action once (not again after a failed load and "Try again"), and only if the admin has not moved on during the reload | "moves focus to the row's action once only: …"; "leaves focus where the user moved it while the list was reloading …" | `UsersPage.tsx` | ✅ Pass |
| US2 | Cancel sends nothing and returns focus to the button that opened the dialog (both actions) | "sends nothing and returns focus to \"%s\" when its confirmation is cancelled …" (`it.each`, 2) | `UsersPage.tsx` | ✅ Pass |
| FR-005 | The guard holds until the list has reloaded | "sends nothing more until the list has reloaded after a reactivation …", "… after a deactivation …"; "does not ask again or send a second deactivation while one is in flight" | `UsersPage.tsx` | ✅ Pass |
| US2 | One change at a time; "Reactivating…"; every row action `aria-disabled` | "sends one reactivation at a time, and keeps the row deactivated when it fails (Git Issue 117, US2)" | `UsersPage.tsx` | ✅ Pass |
| US2 | A failed reactivation shows the error; the row stays "Deactivated" | same | `UsersPage.tsx` | ✅ Pass |
| FR-007 | The "Add user" note says deactivated users stay listed | "says deactivated users stay listed and can be reactivated (Git Issue 117)" | `UsersPage.tsx` | ✅ Pass |
| FR-008 | No axe violation with both states, nor with the Reactivate confirmation open; theme tokens only | "has no accessibility violations with active and deactivated users listed (Git Issue 117)"; "… with the Reactivate confirmation open …"; `a11y.spec.tsx` `/users`; `styling.spec.ts` | `UsersPage.tsx` | ✅ Pass |
| FR-009 | The client reads `GET /api/users?status=all` and decodes `status`, `deactivatedAt` | `http/users.spec.ts` → "lists every user, active and deactivated, …"; `http/dto.spec.ts` → "reads allowed users with their stable id", "rejects … a user with an unknown status" | `http/users.ts`, `http/dto.ts` | ✅ Pass |
| FR-009 | The mock lists both states by email; a deactivation keeps its time; a re-add is active | mock `curation.spec.ts` → "lists active and deactivated users together by email, …"; "deactivates a user and brings the same account back …" | `mock/curation.ts` | ✅ Pass |
| FR-009 | The fixtures answer as the API's `User` | `contractFixtures.spec.ts` (`userJson`, `deactivatedUserJson`) | `contractFixtures.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| An API from before #117 (no `status`, no `deactivatedAt`) | `http/dto.spec.ts` "reads a user without a status, from an API before Git Issue 117, as active" | ✅ |
| An unknown status value | `http/dto.spec.ts` (the refusal `it.each` row) | ✅ |
| Re-adding through "Add user" still brings back the same account, listed once | "brings back the same account when a deactivated email is added again (spec 047, US2)" | ✅ |
| An active email added again | "shows the error and changes nothing when an active email is added again" | ✅ |
| The admin's own row | "offers no role change or deactivation on the signed-in admin's own row …" | ✅ |
| A Deactivate pressed while a reactivation runs | "sends one reactivation at a time, …" (no confirmation opens) | ✅ |
| Reactivate answered 409 (already active elsewhere): error, then the list reloads; "Deactivate" focused, actions usable | "refreshes the list when the user was already reactivated elsewhere (409) …" | ✅ |
| Deactivate answered 404 (already deactivated elsewhere): error, then the list reloads; "Reactivate" focused, actions usable | "refreshes the list when the user was already deactivated elsewhere (404) …" | ✅ |
| Reactivate answered 404, or Deactivate answered 409: error, no reload | "does not reload the list when \"%s\" answers the other action's stale status …" (`it.each`, 2) | ✅ |
| Any other failure: no reload, the row as it was | "does not reload the list after any other failure …" | ✅ |
| A deactivated user without `deactivatedAt`: no empty `<time>` | "shows no time on a deactivated row whose deactivation time is unknown …" | ✅ |

## 5. Manual & Exploratory Checklist

Done on 2026-12-16 against the mock (Vite on port 5799, Chromium in the browser pane, 1440 × 900), signed in as admin;
the server was stopped afterwards.

- [x] "All users" lists `former@partner.org` as "Deactivated" with its time, role as text and "Reactivate".
- [x] "Reactivate" shows "Reactivated", the row reads "Active" with the role select, and focus is on "All users"
  (first run, before the review).
- [x] After the review (T010 to T013), same set-up, dark then light: "Reactivate" opens 'Reactivate user
  "former@partner.org"?' with "They will be able to sign in again as User.", Cancel and a non-destructive (primary)
  "Reactivate"; Cancel and Escape close it with focus back on the opener; confirming shows "Reactivated", the row
  "Active" with "Added by" the admin, and focus on the row's "Deactivate"; deactivating it again (after its
  confirmation) leaves focus on the row's "Reactivate" with the new time. Both dialogs read clearly in both schemes.
- [x] Deactivating `reviewer@partner.org` (after the confirmation) leaves it listed as "Deactivated" with the time.
- [x] Dark and Light schemes: the chips and the time read clearly (by eye).
- [ ] Not checked: a screen reader; widths below 1024px (at the pane's 800px the table scrolls sideways, as it did
  before; the role select gets narrow); Firefox, Safari, Edge.
- [ ] Not checked against the real API (no API was run here; the live server is not to be touched).

## 6. Results

### Latest `npm run verify`

`CI=true npm run verify` at `505a62a` (T025, after the second review of #39), on macOS, Node 22:

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, no findings |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 5681/5681 tests, 250/250 suites | two workers; 21 more than the Home page's run (5660), 9 of them from the review and 4 from the second review |
| build       | ✅ initial JS 138.40 kB gzip | budget 150 kB; sound chunk graph |

### Coverage (`npm run test:coverage`)

| Scope                              | Statements | Branches | Functions | Lines  |
| ---------------------------------- | ---------- | -------- | --------- | ------ |
| All files                          | 94.39%     | 87.33%   | 96.8%     | 96.16% |
| `src/features/users/components/UsersPage.tsx` | 100% | 97.01% | 100% | 100% |
| `src/shared/api/http/users.ts`     | 100%       | 100%     | 100%      | 100%   |
| `src/shared/api/http/dto.ts`       | 100%       | 100%     | 100%      | 100%   |
| `src/shared/api/mock/curation.ts`  | 98.68%     | 91.89%   | 100%      | 100%   |

`src/features/users/index.ts` shows 0%: it is the lazy entry, re-exporting the page, which the specs import directly.

## 7. Known Gaps & Risks

- The page has not been run against the real API; the client is checked against the contract's `User` schema, taken
  from the API branch `117-users-status` (not yet on the API's `develop`).
- Until the API half merges, a build of this branch against the API's `develop` lists the active users only (the
  decoder reads them as active); nothing breaks.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-16 | Ready |
| Reviewer  |      |      |          |
