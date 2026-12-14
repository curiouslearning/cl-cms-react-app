# Test Plan: Requirements screens: tests, accessibility and where they live

**Feature**: `specs/075-requirements-screens/` | **Branch**: `075-requirements-screens` | **Date**: 2026-12-14
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (one product question open, §7)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the Asset requirements page (S22) retired, its address redirected, its button and client call removed.
- US2: the requirements screens that stay reached from, and leading back to, the activity library.
- US3: Requirement versions tested.
- US4: the requirements screens that stay in the app-wide accessibility check.
- US5: the requirements HTTP client tested.

### Out of scope

- Where Requirement versions, Edit requirements and Language assets live for good: Git Issue #75's open product
  question (spec.md). They keep their routes and behaviour.
- The API (its `check` route stays; only the web client stops calling it).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event       | `src/features/requirements/components/*.spec.tsx`, `src/features/activity-library/components/ActivityLibraryPage.spec.tsx`, `src/features/inventory/components/InventoryPage.spec.tsx` |
| Routing (whole app)        | Jest + `renderApp` (mock API)                   | `src/app/pages/RequirementsRedirect.spec.tsx`    |
| Accessibility              | jest-axe                                        | `src/app/a11y.spec.tsx`, the screens' own specs  |
| HTTP client                | Jest + `fakeFetch`                              | `src/shared/api/http/requirements.spec.ts`, `createHttpApi.spec.ts` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/activity-library/model/activityLibrary.spec.ts`, `src/features/requirements/model/requirements.spec.ts` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build, size gate                | `npm run build`, `npm run size`                  |
| Manual / exploratory       | Browser (see §5)                                | n/a                                              |

**Environments**: Node 22, jsdom (automated, `CI=true`, two Jest workers); macOS.

Tests of behaviour that already existed (T001, T002, T008) passed when first written; each was also run against a
deliberately broken page or client and failed as expected (research.md R5; the commits say how). Tests of changed
behaviour (T003 to T007) were written first and seen failing.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | AC1 old address with engine, book, language → activity library, history replaced | `RequirementsRedirect.spec.tsx` → "keeps the game, the book and the language of an old link", "keeps only the parameters the old link had, and nothing else", "replaces the old address in history: Back does not return to it" | `src/app/pages/RequirementsRedirect.tsx` | ✅ Pass |
| US1 | AC2 bare address → nothing picked | `RequirementsRedirect.spec.tsx` → "opens the activity library with nothing picked from the bare address" | `RequirementsRedirect.tsx` | ✅ Pass |
| US1 | AC3 no "Asset requirements" on Content versions | `InventoryPage.spec.tsx` → "has no "Asset requirements" button for a %s: that page is retired" (user, contributor) | `InventoryPage.tsx` | ✅ Pass |
| US1 | AC4 no "POC for CLT-129" | `RequirementsRedirect.spec.tsx` → "keeps the game, the book and the language of an old link" (no text on landing); the page file is deleted and `src/` has no such text (searched) | n/a | ✅ Pass |
| US2 | AC1 language tier → "<name>'s language assets" | `ActivityLibraryPage.spec.tsx` → "links a %s from the tier to the language’s assets across its apps" (3 roles), "has no language-assets link when the tier names nothing"; `activityLibrary.spec.ts` → "links a language to its asset set on the Language assets screen, code encoded" | `LanguageDetail.tsx`, `activityLibrary.ts` | ✅ Pass |
| US2 | AC2 Requirement versions → "Back to the activity library" at the game or book | `RequirementVersionsPage.spec.tsx` → "links "Back to the activity library" to the game or the book (%s) on the activity library" | `RequirementVersionsPage.tsx` | ✅ Pass |
| US2 | AC3 Edit requirements → "Back to the activity library", asking with unsaved edits | `RequirementsBuilderPage.spec.tsx` → "leaves at once while nothing is edited", "asks before "Back to the activity library" leaves unsaved edits, and opens the game on the activity library on Discard" | `RequirementsBuilderPage.tsx` | ✅ Pass |
| US2 | AC4 Language assets → "Back to the activity library" | `LanguageAssetsPage.spec.tsx` → "links back to the activity library, where it is reached from" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US3 | AC1 the versions table | `RequirementVersionsPage.spec.tsx` → "lists every version newest first, the active one marked, …" | `RequirementVersionsPage.tsx` | ✅ Pass |
| US3 | AC2 Show/Hide rules | → "shows a version’s rules behind "Show rules", and hides them again" | same | ✅ Pass |
| US3 | AC3 admin activates after confirming; Cancel | → "lets an admin activate a version after confirming, and logs it; Cancel changes nothing" | same | ✅ Pass |
| US3 | AC4 no Activate or Edit list for user and contributor | → "gives a %s no "Activate" and no "Edit list"" (2 roles); "gives an admin "Edit list", to the editor of the same list" | same | ✅ Pass |
| US3 | AC5 waiting ZIP version note | → "tells %s that a version from an uploaded ZIP isn’t used yet" (admin, user) | same | ✅ Pass |
| US3 | AC6 no versions | → "says so when the list has no versions and nothing is logged" | same | ✅ Pass |
| US3 | AC7 load failure | → "shows the API’s message when the versions can’t be read" | same | ✅ Pass |
| US3 | AC8 a book's description | → "names the book of the game for a book’s list" | same | ✅ Pass |
| US4 | AC1 Requirement versions and Language assets, each role | `a11y.spec.tsx` → "signed in as %s" › `/inventory/requirements/word-garden/versions`, `/inventory/requirements/language-assets` | the pages | ✅ Pass |
| US4 | AC2 the editor for an admin; not-authorized for a user | `a11y.spec.tsx` → "the editor form at /inventory/requirements/word-garden/edit?book=the-fox", "the not-authorized screen at /inventory/requirements/word-garden/edit for user" | `RequirementsBuilderPage.tsx`, `RequireRole` | ✅ Pass |
| US4 | AC3 rules shown and the confirmation open | `RequirementVersionsPage.spec.tsx` → "has no accessibility violations with a version’s rules shown, and with the activation question open" | `RequirementVersionsPage.tsx` | ✅ Pass |
| US5 | AC1 each call: method, path, body, decoding | `http/requirements.spec.ts` → "reads the list in use …", "reads the versions …", "reads one version …", "saves with only the note, the rules and the base revision", "activates a version …", "reads the change log …", "dry-runs unsaved rules …", "imports a parsed file …" | `src/shared/api/http/requirements.ts` | ✅ Pass |
| US5 | AC2 a book's path, encoded | → "puts a book's list under …/cores/{book}, both slugs encoded" | same | ✅ Pass |
| US5 | AC3 refusals | → "refuses a version with %s" (source, validation type, severity), "refuses a change-log entry with an unknown action"; defaults: "fills in what the API may leave out …" | same | ✅ Pass |

FR-004 (no `check` call): `createHttpApi.spec.ts` → "covers all 148 CmsApi members: 140 requests and 8 synchronous
ones, with no stubs" (failed at 149 once the call was gone, then updated).

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Old link with an unknown parameter | `RequirementsRedirect.spec.tsx` → "keeps only the parameters the old link had, and nothing else" | ✅ |
| Language tier that names nothing has no language-assets link | `ActivityLibraryPage.spec.tsx` → "has no language-assets link when the tier names nothing" | ✅ |
| Unknown engine on Requirement versions | `RequirementVersionsPage.spec.tsx` → "shows the API’s message when the versions can’t be read" | ✅ |
| Malformed API answers | `http/requirements.spec.ts` refusals | ✅ |
| A language without versions of a game can't be checked any more | Documented narrowing (spec.md, UISPEC S34, PRD §4); no test | n/a |

## 5. Manual & Exploratory Checklist

Not run for this change (tests and links only, no new visual design); for the reviewer, on the mock (`npm run dev`):

- [ ] `/inventory/requirements?engine=word-garden&book=the-fox&language=sw` opens the activity library at that tier;
  Back does not return to the old address
- [ ] A language tier's "<name>'s language assets" opens Language assets; "Back to the activity library" returns
- [ ] Requirement versions and the editor (admin) lead back to the game's or book's node; the editor asks first with
  unsaved edits
- [ ] Keyboard-only: the new links are reachable in order and show the focus ring
- [ ] Screen reader: the language-assets link reads with its sentence; the two "activity library" links are told apart
  from the menu item

## 6. Results

### Latest `npm run verify` (`CI=true`, after T013, the last commit before this file)

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, 0 errors |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 5412/5412 tests, 244/244 suites | with coverage, two workers |
| build       | ✅      | Vite |
| size        | ✅ 138.26 kB gzip initial JS (budget 150 kB) | 79 chunks, no cycles |

The same gate passed before every commit of the branch. Tests: 5363 on `develop` (`6be477e`) → 5412.

### Coverage (`npm run test:coverage`, part of `verify`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files (floor 80%) | 94.11% | 86.95% | 96.36% | 95.96% |
| `src/features/requirements/components/` | 75.66% | 70.58% | 69.41% | 76.61% |
| `RequirementVersionsPage.tsx` | 94.59% | 97.36% | 100% | 94.28% |
| `RequirementsBuilderPage.tsx` | 69.28% | 64.35% | 58% | 69.91% |
| `LanguageAssetsPage.tsx` | 97.05% | 80.95% | 100% | 96.66% |
| `RequirementTables.tsx` | 25% | 6.25% | 28.57% | 30% |
| `src/app/pages/RequirementsRedirect.tsx` | 100% | 100% | 100% | 100% |
| `src/shared/api/http/requirements.ts` | 96.07% | 83.33% | 100% | 95.91% |

On `develop` the whole run was statements 92.98%, branches 85.28%, functions 94.86%, lines 94.82%.

## 7. Known Gaps & Risks

- **Open product question** (spec.md): where versions and activation (S23), editing, dry run, download and import
  (S24), and a language's asset set (S25) live once the trial screens are retired. Options: keep them as standing
  screens reached from the activity library; move them into the activity library (which then gains admin controls);
  or retire them and leave list maintenance to ZIP uploads, the API and MCP. Until answered they stay as they are.
- **Narrowing**: a language with no versions of a game can no longer be checked against that game's list in the web
  app (S22 could; the activity library checks a language tier).
- **Not covered**: the editor's dry run (and so `RequirementTables`'s check-result table), its download and its
  individual rule fields.
- **Independent review** (constitution, Development Workflow 5) is for the session that started the work.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) for George Dzavashvili | 2026-12-14 | Ready for review |
| Reviewer  |      |      |          |
