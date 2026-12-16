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
| US1 | A deactivation leaves the user listed as "Deactivated", focus on "All users" | "deactivates a user after confirmation (spec 047, US1)"; "moves focus to the \"All users\" title once a user is deactivated …" | `UsersPage.tsx` | ✅ Pass |
| US1 | A deactivated row: role as text, "Reactivate" instead of "Deactivate" | "lists deactivated users with their status …" | `UsersPage.tsx` | ✅ Pass |
| US2 | "Reactivate" → "Reactivated", the row "Active", same id, role and note; focus on "All users" | "reactivates a deactivated user from the row, with the same account, role and note (Git Issue 117, US2)" | `UsersPage.tsx` | ✅ Pass |
| US2 | One change at a time; "Reactivating…"; every row action `aria-disabled` | "sends one reactivation at a time, and keeps the row deactivated when it fails (Git Issue 117, US2)" | `UsersPage.tsx` | ✅ Pass |
| US2 | A failed reactivation shows the error; the row stays "Deactivated" | same | `UsersPage.tsx` | ✅ Pass |
| FR-007 | The "Add user" note says deactivated users stay listed | "says deactivated users stay listed and can be reactivated (Git Issue 117)" | `UsersPage.tsx` | ✅ Pass |
| FR-008 | No axe violation with both states; theme tokens only | "has no accessibility violations with active and deactivated users listed (Git Issue 117)"; `a11y.spec.tsx` `/users`; `styling.spec.ts` | `UsersPage.tsx` | ✅ Pass |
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

## 5. Manual & Exploratory Checklist

Done on 2026-12-16 against the mock (Vite on port 5799, Chromium in the browser pane, 1440 × 900), signed in as admin;
the server was stopped afterwards.

- [x] "All users" lists `former@partner.org` as "Deactivated" with its time, role as text and "Reactivate".
- [x] "Reactivate" shows "Reactivated", the row reads "Active" with the role select, and focus is on "All users".
- [x] Deactivating `reviewer@partner.org` (after the confirmation) leaves it listed as "Deactivated" with the time.
- [x] Dark and Light schemes: the chips and the time read clearly (by eye).
- [ ] Not checked: a screen reader; widths below 1024px (at the pane's 800px the table scrolls sideways, as it did
  before; the role select gets narrow); Firefox, Safari, Edge.
- [ ] Not checked against the real API (no API was run here; the live server is not to be touched).

## 6. Results

### Latest `npm run verify`

`CI=true npm run verify` at `f85c22b` (T002, the last code commit), on macOS, Node 22:

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, no findings |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 5668/5668 tests, 250/250 suites | two workers; 8 more than the Home page's run (5660) |
| build       | ✅ initial JS 138.40 kB gzip | budget 150 kB; sound chunk graph |

### Coverage (`npm run test:coverage`)

| Scope                              | Statements | Branches | Functions | Lines  |
| ---------------------------------- | ---------- | -------- | --------- | ------ |
| All files                          | 94.36%     | 87.27%   | 96.8%     | 96.14% |
| `src/features/users/components/UsersPage.tsx` | 98.01% | 94.23% | 100% | 98.87% |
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
