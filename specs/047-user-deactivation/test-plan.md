# Test Plan: Users page, user ids and deactivation

**Feature**: `specs/047-user-deactivation/` | **Branch**: `issue-47` | **Date**: 2026-12-11
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (with the gate caveat in §6)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: deactivating a user from the Users page ("Deactivate", confirmation, toast, no "Remove").
- US2: re-adding a deactivated email brings back the same account; an active email is refused (409).
- US3: the stable user id (`id`, `createdAt`) in the web `AllowedUser`, the decoder and the mock.

### Out of scope

- Listing deactivated users: the API does not return them (spec Clarifications); a follow-up needs an API endpoint.
- `autoAddManifest` in the client and mock: removed by issue #44 (stacked on this branch).
- The API itself (its spec 037-user-ids is merged).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (page) | Jest + React Testing Library + user-event, the mock API | `src/features/users/components/UsersPage.spec.tsx` |
| Client decoding | Jest over `fakeFetch` | `src/shared/api/http/users.spec.ts`, `http/dto.spec.ts` |
| Mock rules | Jest | `src/shared/api/mock/curation.spec.ts` |
| Accessibility | `jest-axe` | `src/app/a11y.spec.tsx` ("a confirmation" is the Deactivate confirmation) |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |
| Build | Vite production build, size gate | `npm run build`, `npm run size` |

**Environments**: Node 24.2 (macOS), jsdom (automated). No manual browser run.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| --- | --- | --- | --- | --- |
| US1 | 1. "Deactivate" asks "Deactivate user "<email>"?" with the sign-in and re-add text and a destructive button | `UsersPage.spec.tsx` → "deactivates a user after confirmation (spec 047, US1)" | `UsersPage.tsx` | ✅ Pass |
| US1 | 2. Confirming shows "Deactivated" and the user leaves the list | `UsersPage.spec.tsx` → "deactivates a user after confirmation (spec 047, US1)"; `curation.spec.ts` → "deactivates a user and brings the same account back…" | `UsersPage.tsx`, `mock/curation.ts` | ✅ Pass |
| US1 | 3. Nothing on the page says "Remove" | `UsersPage.spec.tsx` → "never says "Remove" (spec 047, US1)" | `UsersPage.tsx` | ✅ Pass |
| US2 | 1. Re-adding a deactivated email (any case) lists it again with the new role and note and the old id | `UsersPage.spec.tsx` → "brings back the same account when a deactivated email is added again"; `curation.spec.ts` → "deactivates a user and brings the same account back when the email is added again" | `UsersPage.tsx`, `mock/curation.ts` | ✅ Pass |
| US2 | 2. Adding an active email shows the error and changes nothing | `UsersPage.spec.tsx` → "shows the error and changes nothing when an active email is added again"; `curation.spec.ts` → "refuses to add an active email again (409)…"; `http/users.spec.ts` → "passes a duplicate on with its message" | `UsersPage.tsx`, `mock/curation.ts` | ✅ Pass |
| US2 | 3. The "Add user" card explains deactivated users and re-adding | `UsersPage.spec.tsx` → "says deactivated users are not listed and can be added again" | `UsersPage.tsx` | ✅ Pass |
| US3 | 1. Decoded users carry `id`; an answer without `id` is a contract error | `http/dto.spec.ts` → "reads allowed users with their stable id (spec 047)" and the row "a user without a stable id (spec 047)"; `http/users.spec.ts` → "lists allowed users, each with its stable id…" | `http/dto.ts`, `types.ts` | ✅ Pass |
| US3 | 2. Mock users have distinct ids; a re-added email gets its old id | `curation.spec.ts` → "gives every user a distinct stable id (spec 047, US3)" and "deactivates a user and brings the same account back…" | `mock/curation.ts`, `mock/seed.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Deactivating, changing or reading a deactivated or unknown email → 404 | `curation.spec.ts` → "answers 404 for a deactivated or unknown email, and 400 when admins deactivate themselves" | ✅ |
| An admin deactivating themselves → 400 | same | ✅ |
| A deactivated user's Google sign-in → 403 | `curation.spec.ts` → "refuses Google sign-in for a deactivated user (spec 047)" | ✅ |
| The Deactivate confirmation has no axe violations | `a11y.spec.tsx` → "dialogs while open › a confirmation" | ✅ |

## 5. Manual & Exploratory Checklist

Not run (no browser session in this change); for the reviewer:

- [ ] On the dev server (mock), deactivate a user, add the email again, check the row returns with the new note.
- [ ] Against the API (test deployment), the same, and check `/api/users` shows the old id.
- [ ] Keyboard: Tab to "Deactivate", Enter, the confirmation takes focus, Escape cancels.

## 6. Results

### Latest `npm run verify` (2026-12-11, at `5f3b0da`'s code, macOS, load average 55 to 88 from other agents)

| Gate | Result | Notes |
| --- | --- | --- |
| lint | ✅ | oxlint, 0 problems |
| typecheck | ✅ | `tsc -b` |
| test | ❌ 5255 / 5269 | 14 failures, all timeouts in suites this change does not touch (App HTTP flows, ContentFormPage, focus, PublishPage, confirmReload, DeliveryBannerSlot, a jsdom timing ratio, a11y `/library?tab=syllables`). Rerunning those 8 suites alone with 2 workers gave a different set (12 timeouts in ContentFormPage, App uploads, a11y). Every spec file the change touches passes. Not a clean run: needs a run on an idle machine or CI. |
| build | ✅ | run separately (verify stops at the failed test step) |
| size | ✅ | 138.03 kB initial JS (budget 150 kB) |

### Coverage (`jest --coverage`, collected over the changed files only)

The run took the whole suite (5243 of 5269 passing, 26 load timeouts in untouched suites); coverage was collected over
the changed source files only:

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `src/features/users/components/UsersPage.tsx` | 96.29% | 81.25% | 100% | 97.91% |
| `src/shared/api/http/users.ts` | 100% | 100% | 100% | 100% |
| `src/shared/api/mock/curation.ts` | 95.66% | 87.17% | 96.11% | 97.44% |
| All three | 95.87% | 86.93% | 96.87% | 97.6% |

No full `npm run test:coverage` figure for the whole app was taken.

## 7. Known Gaps & Risks

- The issue's "show deactivated users" is only partly met (a note on the page): the API does not return them.
  Follow-up: an API endpoint (or a `?include=deactivated` on `GET /api/users`), then a list on this page.
- The full test gate was not seen green locally because of machine load; CI or an idle rerun is needed before merge.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | Claude (agent) | 2026-12-11 | Ready for review |
