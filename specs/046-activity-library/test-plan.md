# Test Plan: Activity library page

**Feature**: `specs/046-activity-library/` | **Branch**: `046-activity-library` | **Date**: 2026-12-11
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (after CI on the pull request)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the tree of engines, books and language tiers, with kinds, version counts and what isn't set up; empty and
  failed loads; the pick in the address.
- US2: an engine's settings, versions (newest marked) and the requirements list in force.
- US3: a book's core versions and its own list, or that only the game's list applies.
- US4: a language tier's versions, its app (state, whether the next Publish ships it, problems) and the library check.
- Read only for every role; the client (`activityLibrary`), the mock, the route, menu item, breadcrumb and prefetch.

### Out of scope

- The API's own rules and tests: the API repo's `src/features/activity-library` and its TESTSPEC.
- Retiring the trial requirements screens: Git Issue #75. They are unchanged here.

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event, jest-axe | `src/features/activity-library/components/ActivityLibraryPage.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/activity-library/model/activityLibrary.spec.ts` |
| Client                     | Jest, `fakeFetch`                               | `src/shared/api/http/activityLibrary.spec.ts`, `createHttpApi.spec.ts` |
| Mock                       | Jest                                            | `src/shared/api/mock/activityLibrary.spec.ts`    |
| App level                  | Jest, jest-axe                                  | `a11y`, `navLabels`, `breadcrumbs`, `prefetch`, `permissions`, `SideNav` specs |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build and size             | Vite production build, `scripts/initial-js.mjs` | `npm run build`, `npm run size`                  |

**Environments**: Node 22 on macOS with `CI=true`, jsdom (automated). Manual: see §5.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1 every engine by title with kind, books, tiers and counts | `ActivityLibraryPage.spec.tsx` → "shows every engine by title with its kind and versions, a game’s languages and a book player’s books and their languages" | `ActivityTree.tsx` | ✅ Pass |
| US1 | 2 reserved engine or book shown as not set up | → "lists a reserved engine or book that has no record and no upload as not set up, with no versions" | `ActivityTree.tsx` | ✅ Pass |
| US1 | 3 nothing uploaded or reserved | → "says so when nothing is uploaded or reserved" | `ActivityLibraryPage.tsx` | ✅ Pass |
| US1 | 4 load failure with "Try again" | → "shows why the list failed to load, and loads it on "Try again"" | `ActivityLibraryPage.tsx` | ✅ Pass |
| US1 | FR-003 pick in the address | → "keeps the pick in the address and marks it in the tree; an address with a pick opens it"; `activityLibrary.spec.ts` → "reads the pick from the address …", "writes a pick back as the same address, encoded" | `model/activityLibrary.ts` | ✅ Pass |
| US2 | 1 settings, versions newest first, list in force | → "shows an engine’s settings, its versions newest first with the newest marked, and its list in force", "lists every engine version, newest first, and marks the one the next Publish uses" | `EngineDetail.tsx`, `VersionsTable.tsx` | ✅ Pass |
| US2 | 2 no list in force | → "says when an engine has no requirements list in use" | `EngineDetail.tsx` | ✅ Pass |
| US2 | 3 reserved engine | → "says a reserved engine’s settings come with its first upload" | `EngineDetail.tsx` | ✅ Pass |
| US2 | 4 unknown engine | → "says when the engine in the address isn’t in the activity library" | `DetailParts.tsx` | ✅ Pass |
| US3 | 1 book versions and its own list | → "shows a book’s core versions and its own list, applied on top of the game’s" | `BookDetail.tsx` | ✅ Pass |
| US3 | 2 no list of its own | → "says when a book has no list of its own" | `BookDetail.tsx` | ✅ Pass |
| US4 | 1 versions, app, why not shipped | → "shows the tier’s versions and its app, and why the next Publish doesn’t ship it" | `LanguageDetail.tsx` | ✅ Pass |
| US4 | 2 check per rule with failing items | → "shows the library check per rule, with the failing items behind a toggle named after the rule" | `LibraryCheck.tsx` | ✅ Pass |
| US4 | 3 no list in force | → "says nothing is checked when no list is in use"; "reads a game’s tier from the mock, …" (game wording) | `LibraryCheck.tsx` | ✅ Pass |
| US4 | 4 language not listed or no app | → "says there is no check when the language isn’t listed or has no app for the game" | `LanguageDetail.tsx`, `LibraryCheck.tsx` | ✅ Pass |
| US4 | 5 check couldn't run | → "says why the check couldn’t run" | `LibraryCheck.tsx` | ✅ Pass |
| all | FR-001 menu item, all roles | `permissions.spec.ts`, `SideNav.spec.tsx`, `navLabels.spec.tsx`, `breadcrumbs.spec.ts` | `permissions.ts` | ✅ Pass |
| all | FR-007, SC-003 no data-changing control | → "offers no control that changes data, for any role" | page | ✅ Pass |
| all | FR-008 detail failure with "Try again" | → "shows why a detail failed to load, and loads it on "Try again"" | `DetailParts.tsx` | ✅ Pass |
| all | FR-009 client | `http/activityLibrary.spec.ts` (6), `createHttpApi.spec.ts` | `http/activityLibrary.ts` | ✅ Pass |
| all | FR-010 mock | `mock/activityLibrary.spec.ts` (6) | `mock/activityLibrary.ts` | ✅ Pass |
| all | FR-011, SC-004, SC-005 lazy page, no axe violations | → "has no accessibility violations", "… with a tier picked"; `a11y.spec.tsx` `/activity-library?engine=word-garden&book=the-fox&language=sw` for every role; `prefetch.spec.ts`; the size gate | `routes.tsx`, `lazyPages.ts` | ✅ Pass |
| all | FR-012 trial requirements screens unchanged | `LanguageAssetsPage.spec.tsx` and the rest of the suite still pass; no file of `src/features/requirements` changed | n/a | ✅ Pass |
| all | SC-001, SC-002 clicks from the menu | Manual (§5): counted by design (menu → node → detail), not measured | n/a | ⏳ |

Red before green: each task's new cases failed before its code (T001 new client and mock specs; T002 page, model and
a11y case; T003 7 of 70; T004 8 of 19; T005 3 of 16; T006 9 of 31), as recorded in the commit bodies.

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| A tier the API has no versions for (404) | → "says a tier the API has no versions for has none" | ✅ |
| A book the game doesn't have | → "says when the book in the address isn’t one of the game’s" | ✅ |
| A language without a display name shows its code | `activityLibrary.spec.ts` → "words a tier’s versions, a kind and a language" | ✅ |
| An app problem code the client doesn't know | `http/activityLibrary.spec.ts` → "keeps an app problem code it does not know, …"; `activityLibrary.spec.ts` → "words an app’s problems, an unknown one included" | ✅ |
| A malformed answer | `http/activityLibrary.spec.ts` → "rejects a malformed answer" | ✅ |
| No session | `mock/activityLibrary.spec.ts` → "needs a session" | ✅ |
| A session that ends while the page is open | Shared session guard (`sessionGuard.ts` covers the namespace); no case on this page | ⏳ |
| A check with warnings only; an empty rule list | Not automated on this page | ⏳ |

## 5. Manual & Exploratory Checklist

Not run for this plan:

- [ ] Keyboard only: the tree links, the failing-items toggles, "Try again"
- [ ] Screen reader: the tree's nested lists and `aria-current`, the status chips
- [ ] Contrast of the kind and status chips in light and dark themes
- [ ] Layout at 360px, 768px and 1280px (single column below `lg`)
- [ ] Cross-browser: Chrome, Firefox, Safari, Edge (latest)
- [ ] Against the real API (the routes are merged there), not only the mock

## 6. Results

### Latest `npm run verify`

The steps of `verify`, run one after another on 2026-12-11 at `2850016` on macOS with `CI=true`, the tests capped at
two workers (`jest --coverage --maxWorkers=2`, which also gives the coverage below):

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, exit 0 |
| typecheck   | ✅      | `tsc -b`, exit 0 |
| test        | ✅ 5379 passed, 5379 total | 248 passed, 248 total |
| build       | ✅      | `tsc -b && vite build`; the page's own chunk is 4.84 kB gzip |
| size        | ✅      | 138.21 kB initial JS, Vite's gzip sizes (budget 150 kB) |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/features/activity-library/components` | 94.68% | 87.61% | 100% | 93.58% |
| `src/features/activity-library/model` | 93.54% | 92% | 100% | 92.3% |
| `src/shared/api/http/activityLibrary.ts` | 100% | 100% | 100% | 100% |
| `src/shared/api/mock/activityLibrary.ts` | 100% | 81.63% | 100% | 100% |
| All files | 91.5% | 83.92% | 93.29% | 93.41% |

## 7. Known Gaps & Risks

- The detail's loading state for books and languages before a pick resolves, and the warnings-only check, have no test
  of their own (§4).
- The HTTP fixtures follow the API's contract by hand; no test compares them with the API's `docs/openapi.yaml`
  (TESTSPEC §35).
- The check view copies small label maps from the requirements feature (architecture rule); if those labels change,
  both need editing until #75 retires the trial screens.
- Manual checks (§5) were not run for this plan.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | George Dzavashvili | | |
| Reviewer  |      |      |          |
