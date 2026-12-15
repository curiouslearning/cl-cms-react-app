---

description: "Tasks for spec 075, the requirements screens: tests, accessibility and where they live (React)"
---

# Tasks: Requirements screens: tests, accessibility and where they live (Git Issue #75)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/routes.md](contracts/routes.md)

**Prerequisites**: branch `075-requirements-screens` from `origin/develop` (`6be477e`), which has the activity library
(#46).

**Tests**: MANDATORY (Constitution III). A task that changes behaviour writes its `it(...)` cases first, runs them on
the tree before the task and sees them fail, then makes them pass. A task that only adds tests of existing behaviour
(T001, T002, T008) runs each new case once against a deliberately wrong expectation while writing it (research.md
R5), and says so in its commit body. A task that removes code removes that code's tests in the same commit.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US5)

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(requirements-screens): <TaskID> <summary>`,
  body `Spec: specs/075-requirements-screens/tasks.md#<TaskID>`, then the `Co-Authored-By` trailer.
- Normal mode: `CI=true npm run verify` passes before every commit, run alone, in the foreground.
- The spec artifacts are committed as `docs(requirements-screens): ...` before T001.

## Phase 1: User Story 5 - The requirements HTTP client is tested (Priority: P2)

**Goal**: every requirements call is tested for method, path, body and decoding. Done first because it guards the
client while T007 removes `check`.

**Independent Test**: `npx jest src/shared/api/http/requirements.spec.ts --maxWorkers=2`.

- [X] T001 [P] [US5] Test the requirements HTTP client's calls in `src/shared/api/http/requirements.spec.ts`: `get`
  (GET `/api/requirements/<engine>`), `versions` (unwraps `{ versions }`), `version` (`/versions/<n>`), `save` (POST
  with `note`, `rules`, `baseRevision` only), `activate` (POST `/versions/<n>/activate`), `log` (unwraps `{ entries }`,
  both `saved` and `activated` entries), `dryRun` (POST `/dry-run` with `language` and `rules`), `importFile` (POST
  `/import` with the parsed file as the body); a book's scope uses `/cores/<book>` with both slugs encoded; decoding
  fills `allMustPass` false and drops absent filter fields; an unknown source, validation type or log action is
  refused. Tests only (existing behaviour).

## Phase 2: User Story 3 - Requirement versions is tested (Priority: P1)

**Goal**: S23 has a colocated spec for its acceptance scenarios.

**Independent Test**: `npx jest src/features/requirements/components/RequirementVersionsPage.spec.tsx --maxWorkers=2`.

- [X] T002 [P] [US3] Add `src/features/requirements/components/RequirementVersionsPage.spec.tsx`, rendering the page
  at `/inventory/requirements/:engine/versions` against the mock API with versions saved through it first: the table
  (newest first, active marked, "Where from", note or "none", rule count, saved, by) (AC1); "Show rules"/"Hide rules"
  with `aria-expanded` (AC2); an admin activates after the confirmation (toast "Version <n> is now active", the log
  gains "Activated version …"), Cancel changes nothing (AC3); a user and a contributor get no "Activate" and no "Edit
  list" (AC4); the waiting note for a ZIP version for an admin and for a user (AC5); no versions: "No versions saved
  yet." and "Nothing yet." (AC6); a load failure shows the API's message (AC7); `?book=` names the book in the
  description (AC8); axe with the rules shown and with the confirmation open (US4 AC3). Tests only (existing
  behaviour).

## Phase 3: User Story 2 - The screens that stay are reached from the activity library (Priority: P1)

**Goal**: no screen that stays links to S22; S25 has a way in.

**Independent Test**: the specs of S23, S24, S25 and S34 named below.

- [X] T003 [US2] Replace "Back to results" with "Back to the activity library" on S23 and S24: `activityLibraryPath(scope)`
  (`/activity-library?engine=<e>[&book=<b>]`) replaces `resultsPath` in
  `src/features/requirements/model/requirements.ts`; `RequirementVersionsPage.tsx` and `RequirementsBuilderPage.tsx`
  use it (the builder's link keeps its unsaved-changes guard). Tests first in `RequirementVersionsPage.spec.tsx`
  (the link's target for a game and for a book) and `RequirementsBuilderPage.spec.tsx` (the guarded link now named
  "Back to the activity library", Discard follows it to the activity library) (US2 AC2, AC3).
- [X] T004 [P] [US2] Add "<name>'s language assets" to a loaded language tier on the activity library:
  `languageAssetsPath(code)` in `src/features/activity-library/model/activityLibrary.ts`
  (`/inventory/requirements/language-assets?language=<code>`), the link under the library check in
  `src/features/activity-library/components/LanguageDetail.tsx`. Tests first in
  `src/features/activity-library/components/ActivityLibraryPage.spec.tsx` (shown for each role, opens Language
  assets for that language) and `model/activityLibrary.spec.ts` (the path, code encoded) (US2 AC1).
- [X] T005 [P] [US2] Replace "Asset requirements" with "Back to the activity library" (`/activity-library`) on Language assets in
  `src/features/requirements/components/LanguageAssetsPage.tsx`. Test first in `LanguageAssetsPage.spec.tsx`: the
  case "keeps the picked language on the link back to the asset requirements" and the link check in "asks for another
  language when one is picked, and keeps it in the URL and on the link back" are rewritten for the new link (US2 AC4).

## Phase 4: User Story 1 - The superseded Asset requirements page is gone (Priority: P1)

**Goal**: S22, its POC text, its way in and its client call are gone; its address redirects.

**Independent Test**: `RequirementsRedirect.spec.tsx`, `InventoryPage.spec.tsx`, `createHttpApi.spec.ts`.

- [X] T006 [US1] Retire S22: delete `src/features/requirements/components/RequirementsPage.tsx` and its export from
  `src/features/requirements/index.ts` and `src/app/pages/lazyPages.ts`; add `src/app/pages/RequirementsRedirect.tsx`
  (keeps `engine`, `book`, `language`; `replace`) on the `/inventory/requirements` index route in
  `src/app/routes.tsx`; remove the "Asset requirements" button from
  `src/features/inventory/components/InventoryPage.tsx`; remove `uploadedBooks` (only S22 used it) from
  `model/requirements.ts`, with its case in `model/requirements.spec.ts`; reword the "POC
  (CLT-129)" comments in the files touched; README's route line says the index redirects. Tests first:
  `src/app/pages/RequirementsRedirect.spec.tsx` (the three parameters kept, none, Back does not return to the old
  address, no "POC for CLT-129" on the landing page) and `InventoryPage.spec.tsx` (no "Asset requirements" for any role) (US1 AC1 to AC4).
- [X] T007 [US1] Remove the client call only S22 used: `RequirementsApi.check` from `src/shared/api/CmsApi.ts`,
  `src/shared/api/http/requirements.ts` and `src/shared/api/mock/requirements.ts`, and its row in
  `src/shared/api/http/createHttpApi.spec.ts` (the mock's internal check builder stays for `appCheck` and `dryRun`)
  (FR-004).

## Phase 5: User Story 4 - The accessibility check covers the screens that stay (Priority: P1)

**Goal**: S23, S24 and S25 are in the app-wide axe check with zero violations.

**Independent Test**: `npx jest src/app/a11y.spec.tsx --maxWorkers=2`.

- [X] T008 [US4] In `src/app/a11y.spec.tsx`: add `/inventory/requirements/word-garden/versions` ("Requirement
  versions") to the per-role URLs, `/inventory/requirements/word-garden/edit` to the editor forms (admin) and to the
  not-authorized screens (user); Language assets stays; the "names the Language assets page's picker" case stays.
  Fix any violation found in the same commit (US4 AC1, AC2).

## Phase 6: Polish (living documents, changelog, test plan)

- [X] T009 Update `docs/specs/PRD.md`: R-26 to R-28 rows and section 4's note (S22 retired into the activity library;
  S23 to S25 stay until the open question of #75 is answered); Status, Last updated, change-log line.
- [X] T010 Update `docs/specs/DEVSPEC.md`: the route table (redirect), the client table (no `check`), section 18
  (activity library link to Language assets), section 19 (no Check page, the links), the a11y line; Status, Last
  updated, change-log line.
- [X] T011 Update `docs/specs/UISPEC.md`: S20 (no "Asset requirements"), S22 (heading kept, removed note), S23 to S25
  (links), S34 (language assets link, the changes line), §6.1, §6.2 (redirect), §7.5 (the requirements screens in
  the check), the role tables; Status, Last updated, change-log line.
- [X] T012 Update `docs/specs/TESTSPEC.md`: inventory counts by grep, the rows of the new and changed specs, sections
  13, 22.1, 26, 32, 35, the pass count; Status, Last updated, change-log line.
- [X] T013 Update `CHANGELOG.md` under `## [Unreleased]` (Removed: the Asset requirements page; Changed: links;
  Added: tests), linking `specs/075-requirements-screens/`.
- [X] T014 Generate `specs/075-requirements-screens/test-plan.md` from `.specify/templates/test-plan-template.md`
  (traceability of every acceptance scenario, coverage and `verify` results, the open question as a known gap).

## Phase 7: Review changes of 2026-12-15 (the check path, US6, and the review's nits)

The independent review of PR #34 asked for changes, and George Dzavashvili decided in chat on 2026-12-15 to keep a
check path (spec.md, Session 2026-12-15). Each task is red first and its own commit.

- [X] T015 [US6] Restore `RequirementsApi.check(scope, language)` in `src/shared/api/CmsApi.ts`,
  `src/shared/api/http/requirements.ts` (`GET <scope>/check?language=`) and `src/shared/api/mock/requirements.ts`
  (signed-in; 404 for an unknown game, book or language), as it was at `6be477e`. Tests first: the
  `requirements.check` row in `src/shared/api/http/createHttpApi.spec.ts` (149 members, 141 requests), a game's and a
  book's check in `src/shared/api/http/requirements.spec.ts`, and the mock's check in
  `src/shared/api/mock/requirements.spec.ts` (FR-004, FR-012).
- [X] T016 [US6] The check path on the activity library: a part "Check a language" (select of the pickable languages,
  opening that language's node) on `EngineDetail.tsx` and `BookDetail.tsx`; `LanguageDetail.tsx` shows the
  requirements check when the node has no versions (after its "No “<code>” versions…" line) or its tier has no per-app
  check; `LibraryCheck.tsx` takes the shared shape and `checkFromRequirements` in `model/activityLibrary.ts` maps a
  `RequirementCheck` to it. Tests first in `ActivityLibraryPage.spec.tsx` (each role; a language with no versions;
  a tier without an app; no list; unknown language; failure with "Try again"; axe) and `activityLibrary.spec.ts`
  (the mapping) (US6 AC1 to AC5).
- [X] T017 [US1] An old link with only `language` opens Language assets for that language:
  `src/app/pages/RequirementsRedirect.tsx`. Test first in `RequirementsRedirect.spec.tsx` (US1 AC5; review nit 2).
- [X] T018 [US2] Language assets' "Back to the activity library" returns to the node the person came from:
  `languageAssetsPath(code, engine, book)` in `model/activityLibrary.ts` carries `engine` and `book`;
  `LanguageAssetsPage.tsx` builds the back link from `engine`, `book` and the language in its address, keeping them
  when the language changes. Tests first in `ActivityLibraryPage.spec.tsx`, `activityLibrary.spec.ts` and
  `LanguageAssetsPage.spec.tsx` (US2 AC4; review nit 3).
- [X] T019 Test the editor's dry run in `RequirementsBuilderPage.spec.tsx`: an admin picks a language, runs the dry
  run of the unsaved list and reads the per-rule result (FR-013; review nit 4).
- [X] T020 `RequirementVersionsPage.spec.tsx`'s `renderPage` passes `requireSession: true` instead of an unused
  `role: 'admin'` (the role comes from the mock's controls) (review nit 6).
- [X] T021 Reword the leftover "POC (CLT-129)" comments in `src/shared/api/types.ts`, `uploadRules.ts`,
  `UploadCards.tsx`, `http/uploads.ts`, `mock/catalog.ts` and `requirements/model/requirements.ts` (review nit 7).
- [X] T022 Update `docs/specs/PRD.md` (v0.9): section 4's note and the R-27 row (the check path; R-27 fully met for
  every role); Status, Last updated, change-log line.
- [X] T023 Update `docs/specs/DEVSPEC.md` (v0.14): the client table (`check` back), section 17.1 (the check path, the
  language-assets link with the pick), section 19 and the redirect row (language only); Status, Last updated,
  change-log line.
- [X] T024 Update `docs/specs/UISPEC.md` (v0.10): S34 (the check part, the node without versions, the notes), S24
  (the sidebar and Back ask; the breadcrumb is not a link; review nit 5), S25 (the back link), §6.2 (language-only
  links), the role table row; Status, Last updated, change-log line.
- [X] T025 Update `docs/specs/TESTSPEC.md` (v0.14): recount by grep, the changed rows, section 26 (the dry run),
  R-27, section 35, the pass count; Status, Last updated, change-log line.
- [X] T026 Update `CHANGELOG.md` (the check path; no narrowing) and `test-plan.md` (US6, the new cases, results).

## Phase 8: Second review of 2026-12-15 (focus, load failure, wording)

- [X] T027 [US6] Focus after "Check <language>": the link marks the pick as the tree does (`PendingPick.mark`, set by
  the page) and replaces the history entry like a tree pick; a node with no versions gets a detail heading (h2
  "<name> (<code>)" with "No “<code>” versions for this game." under it, the name from the pickable languages, the
  code alone otherwise), so focus lands on the h2 for a game, a book and a tier with no app. Tests first in
  `ActivityLibraryPage.spec.tsx` (review item 1).
- [X] T028 [US6] A failed language list in "Check a language" shows `LoadFailure` ("Couldn't load the languages:
  <message>", "Try again: load the languages") with a retry, in the app's straight apostrophe. Test first (review items
  2, 5).
- [X] T029 [US1] The redirect's comment and spec.md's Q3 give the true reason for language-only links (the old page
  fell back to the first game, an arbitrary pick; Language assets is the language-wide view); Language assets gets a
  one-line pointer to "Check a language" on the activity library. Test first in `LanguageAssetsPage.spec.tsx`
  (review item 3).
- [X] T030 Remove the double blank line in `DetailParts.tsx` (review item 6).
- [X] T031 Update `docs/specs/UISPEC.md` (v0.11): S34's focus note and picker rows, S25's pointer, the attribution
  moved next to "keep a check path" with the pickable-languages limit as the implementation's choice (review item 4).
- [X] T032 Update `docs/specs/PRD.md` (v0.10): section 4's attribution (review item 4).
- [X] T033 Update `docs/specs/TESTSPEC.md` (v0.15): the counting pattern widened to `it.each<T>(` and the inventory
  recounted (review item 7), the changed rows, the pass count.
- [X] T035 Update `docs/specs/DEVSPEC.md` (v0.15): "Check <language>" is a pick (`PendingPick.mark`), `NoVersions` and its
  heading, the picker's retry.
- [X] T034 Update `test-plan.md` and `CHANGELOG.md` for T027 to T029.

## Dependencies

- T001 and T002 first (they guard the code later tasks change); T003 needs T002's spec file.
- T004, T005 independent of T003.
- T006 after T003 to T005 (nothing links to S22 when it goes); T007 after T006.
- T008 after T003 (the screens' final links).
- T009 to T014 after T008, in order.
- T015 before T016; T016 before T018 (both change `LanguageDetail.tsx`); T017, T019 to T021 independent; T022 to T026
  last, in order.

## Parallel examples

- T001 with T002; T004 with T005. Commits stay one per task and in ID order.

## Implementation strategy

US2 then US1 is the issue's "remove the trial screen" part; US3 to US5 its "tests and accessibility" part. Every task
leaves the gate green, so the branch can stop after any task.
