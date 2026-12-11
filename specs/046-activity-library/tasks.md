---

description: "Tasks for spec 046, the activity library page (React)"
---

# Tasks: Activity library page (Git Issue #46)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/activity-library-client.md](contracts/activity-library-client.md)

**Prerequisites**: branch `046-activity-library` from `origin/develop` (`0e27d89`); the API's `/api/activity-library`
routes (merged, unchanged here)

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run on the tree before the
task and seen failing, then pass on the task's tree.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US4)

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(activity-library): <TaskID> <summary>`,
  body `Spec: specs/046-activity-library/tasks.md#<TaskID>`, then the `Co-Authored-By` trailer.
- Fast mode (the user asked for it): each task commit runs `npm run lint`, `npm run typecheck` and the spec files for
  the files it touches, and says so in a `Gates (fast mode): …` body line. One full `npm run verify` runs at the end
  of the branch (T012).
- The spec artifacts are committed as `docs(activity-library): ...` before T001.

## Phase 1: Foundational (client and mock)

**Purpose**: the three reads, for every story.

- [X] T001 Add the activity library API client and mock:
  - Types in `src/shared/api/types.ts` (data-model.md: `ActivityKind`, `TierVersion`, `TierSummary`,
    `ActivityLanguage`, `ActivityBook`, `ActivityEngine`, `ActivityLibrary`, `RequirementsSummary`,
    `EngineSettings`, `ActivityBookDetail`, `ActivityEngineDetail`, `ActivityLangApp`, `ActivityLangDetail`;
    `newest` and every `… | null` field nullable as the API says).
  - `ActivityLibraryApi` and `CmsApi.activityLibrary` in `src/shared/api/CmsApi.ts`; one line in
    `src/shared/api/sessionGuard.ts`.
  - `src/shared/api/http/activityLibrary.ts`: `tree()`, `engine(slug)`, `language(slug, code, book)` (`?book=` only
    for a book) with decoders; reuse the app-check decoder exported from `http/requirements.ts` and the problem and
    pack decoders exported from `http/languageApps.ts`; one line in `http/createHttpApi.ts`.
  - `src/shared/api/mock/activityLibrary.ts`: the tree from the mock's engine slugs, engines, cores and items (engines
    and books by title, languages by display name); settings with `userType: 'child'`; versions newest first;
    requirements in force from `mock/requirements.ts` (which now exposes them and its check to this module); the app
    from `buildLanguageApps`; 404 for an unknown engine and for a language tier with no version. Wire it in
    `mock/createMockApi.ts`.
  - Tests: new `http/activityLibrary.spec.ts` (requests, field-for-field decoding, an unknown problem kept, a
    malformed answer rejected), new `mock/activityLibrary.spec.ts` (tree shape and order, engine detail with a saved
    list, a book's list, a language tier's app and check, the 404s); `http/createHttpApi.spec.ts` lists the three
    members and the new counts.

**Checkpoint**: `api.activityLibrary` answers in the mock and over HTTP.

## Phase 2: User Story 1 - See every game in three tiers (P1) 🎯 MVP

**Goal**: the page and its tree, reachable from the menu.

**Independent Test**: `ActivityLibraryPage.spec.tsx` (tree cases); the menu specs.

- [X] T002 [US1] Add the activity library page with its tree:
  - `src/features/activity-library/`: `index.ts`, `model/activityLibrary.ts` (kind and version labels, the pick read
    from and written to the address), `components/ActivityLibraryPage.tsx` (header, `ListDetailLayout`, load failure
    with "Try again", empty state, the detail panel's "pick something" state), `components/ActivityTree.tsx` (nested
    lists of links, `aria-current` on the pick, "Not set up", counts and newest version).
  - The route `/activity-library` (`src/app/routes.tsx`), the lazy page (`src/app/pages/lazyPages.ts`,
    `pages/sectionLoaders.ts`) and the prefetch target (`src/build/prefetchManifest.ts`).
  - Tests: new `model/activityLibrary.spec.ts`; new `components/ActivityLibraryPage.spec.tsx` (US1 scenarios 1 to 4,
    the pick kept in the address, jest-axe); `src/app/a11y.spec.tsx` lists `/activity-library`.
- [X] T003 [US1] Add "Activity library" to the menu, first in "Games" (`src/features/auth/model/permissions.ts`).
  Tests: `permissions.spec.ts`, `layout/SideNav.spec.tsx`, `layout/breadcrumbs.spec.ts`, `navLabels.spec.tsx`,
  `prefetch.spec.ts` list it.

**Checkpoint**: every role opens the page from the menu and sees the tree.

## Phase 3: User Story 2 - An engine's settings, versions and requirements (P1)

- [X] T004 [US2] Show the picked engine: `components/EngineDetail.tsx` and `components/VersionsTable.tsx` (settings or
  "not set up", versions newest first with the newest marked, the list in force or none, links to Content versions
  and the requirement versions screen), the unknown-engine message; requirement source labels in the model. Tests:
  `ActivityLibraryPage.spec.tsx` US2 scenarios 1 to 4 and a detail load failure with "Try again";
  `model/activityLibrary.spec.ts` (list summary wording).

## Phase 4: User Story 3 - A book's versions and its own requirements (P2)

- [X] T005 [US3] Show the picked book: `components/BookDetail.tsx` (core versions, its own list or "only the game's
  list applies"). Tests: `ActivityLibraryPage.spec.tsx` US3 scenarios 1 and 2.

## Phase 5: User Story 4 - A language tier, its app and its library check (P1)

- [X] T006 [US4] Show the picked language tier: `components/LanguageDetail.tsx` and `components/LibraryCheck.tsx`
  (versions; the app's title, state, whether the next Publish ships it and its problems, or none; the check table
  with failing items behind a toggle named after the rule; no list, no check, check failed); problem and check
  wording in the model. Tests: `ActivityLibraryPage.spec.tsx` US4 scenarios 1 to 5 and the tier-without-versions
  edge case, jest-axe with a tier picked; `model/activityLibrary.spec.ts`.

**Checkpoint**: all four stories work; nothing on the page changes data.

## Phase 6: Living documents and polish

- [X] T007 Update `docs/specs/PRD.md`: R-21 delivered by `activity-library` (out of "no web part"); R-17, R-19, R-26
  to R-28 list it too; v0.3, date, change log.
- [X] T008 Update `docs/specs/DEVSPEC.md`: lazy sections, route and menu tables, the `activityLibrary` endpoints, the
  page's behaviour, the mock; version, date, change log.
- [X] T009 Update `docs/specs/UISPEC.md`: a new screen S34 Activity library; the sidebar table, breadcrumbs, the
  reachable-screens and visibility tables; version, date, change log.
- [ ] T010 Update `docs/specs/TESTSPEC.md`: the counts, the HTTP and mock rows, a section for the
  `activity-library` feature, the requirement coverage rows; version, date, change log.
- [ ] T011 `CHANGELOG.md`: an entry under `[Unreleased]` → Added, linking this folder.
- [ ] T012 `specs/046-activity-library/test-plan.md` from `.specify/templates/test-plan-template.md`, with the full
  `npm run verify` and `npm run test:coverage` results (final task).

## Dependencies

T001 → T002 → T003; T002 → T004 → T005 (the book detail reads the engine detail); T004 → T006 (shares
`VersionsTable`); T003 to T006 → T007 to T010 → T011 → T012.

## Parallel opportunities

None worth taking: one agent, and T002 to T006 all edit `ActivityLibraryPage.spec.tsx`. The documents T007 to T010
could be written in parallel ([P] in principle) but are committed one by one.

## Implementation strategy

MVP = T001 to T003 (the tree from the menu). Each of T004 to T006 then adds one kind of detail, independently
testable through the page spec.

## Analysis (2026-12-11, `/speckit-analyze`, before implementing)

No critical or high findings. Coverage: FR-001 T003; FR-002, FR-003, FR-008 (tree) T002; FR-004, FR-007, FR-008
(detail) T004; FR-005 T005; FR-006 T006; FR-009, FR-010 T001; FR-011 T002, T006 (jest-axe), T012 (`npm run size`);
FR-012 no task (nothing in the trial screens changes; their specs run in T012's `verify`). SC-001 to SC-003 by the
page spec (clicks from the menu, every role, no change controls); SC-004 T002, T006; SC-005 T012.

| ID | Severity | Finding | Decision |
|---|---|---|---|
| E1 | Low | FR-012 has no task of its own | Accepted: covered by the existing requirements specs in the final `verify` |
| U1 | Low | A language tier's own load failure has no case (only the engine detail's) | Accepted: the panels share one failure component; T004's case covers it |
| C1 | Low | Constitution IV asks for every gate at every commit | Fast mode, as the user asked; recorded in each commit body; full `verify` at T012 |
