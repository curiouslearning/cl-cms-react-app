---

description: "Tasks for spec 111, the Home page (React)"
---

# Tasks: Home page, what needs attention (Git Issue #111)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/home-client.md](contracts/home-client.md)

**Prerequisites**: branch `111-home-page` from `origin/develop` (`371f98e`); the API's `GET /api/home/summary` (merged
into the API's `develop` by PR #126, unchanged here)

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run on the tree before the
task and seen failing, then pass on the task's tree.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US5)

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(111-home-page): <TaskID> <summary>`,
  body `Spec: specs/111-home-page/tasks.md#<TaskID>`, then the `Co-Authored-By` trailer.
- Fast mode (the user approved it): each task commit runs typecheck, lint and the spec files for the files it touches,
  and says so in a `Gates (fast mode): …` body line. One full `CI=true npm run verify` runs at the end of the branch,
  before the documents' counts are written.
- The spec artifacts are committed as `docs(111-home-page): ...` before T001.

## Phase 1: Foundational (client and mock)

**Purpose**: the one read, for every story.

- [X] T001 Add the Home summary API client and mock:
  - Types in `src/shared/api/types.ts` (data-model.md: `HomeSummary` and its parts; `library`, `uiText`, `live`,
    `running`, `pending`, `pendingError`, `publishedAt`, `rollbackOf`, `summary`, `comparedTo`, `reason`, `message`
    nullable as the API says; `failed: ('library' | 'checks')[]`).
  - `HomeApi` and `CmsApi.home` in `src/shared/api/CmsApi.ts`; `home` in `src/shared/api/sessionGuard.ts`.
  - `src/shared/api/http/home.ts`: `GET /api/home/summary`, decoded (app problems through the language-apps decoder,
    an unknown code kept); `createHttpApi.ts` wires it; `createHttpApi.spec.ts` lists the member.
  - `src/shared/api/mock/home.ts`: the summary from the mock's data per API DEVSPEC section 38 (research R2), reusing
    pure helpers exported from `mock/library.ts`, `mock/uiTexts.ts` and `mock/revisions.ts`, `buildLanguageApps` and
    the requirements lists' `appCheck`; `createMockApi.ts` wires it.
  - `src/test/contractFixtures.ts`: `homeSummaryJson`, checked against `HomeSummary` after refreshing
    `src/test/contract/openapi-schemas.json` from the API's `develop` (research R6).
  - Tests: new `http/home.spec.ts` and `mock/home.spec.ts`; `contractFixtures.spec.ts` maps the fixture.

### Fixes

- [X] T014 Fix T001: no issue number that reads as a hex colour in source files. `styling.spec.ts` refuses
  `#` and three to eight hex digits after a quote or space, so " #111" and " #126" in comments failed it; the comments
  say "Git Issue 111" and "126".

- [X] T015 Fix T007: a long language code (for example `haitian-creole`) broke one letter per line in the readiness
  table, as the shared `Code` may break anywhere; the code now stays on one line and the name wraps instead (found
  in the browser check against the mock). Test: `components/HomePage.spec.tsx`.

### Review of PR #38 (changes requested, 2026-12-16)

- [X] T016 Fix T007 (review 1): percentages floored after dividing showed 28% for 29 of 100 (also 57, 58), as
  `29 / 100 * 100` is 28.999… in floating point; `share()` in `model/homeWords.ts` multiplies first. Test:
  `model/homeWords.spec.ts` ("rounds percentages down", 29, 57 and 58 of 100).

- [X] T017 Fix T002 (review 2): `scripts/smoke-prod.mjs` waited for the h1 "Languages" after sign-in, which now lands
  on Home, so `npm run smoke:prod` would time out; it waits for "Home" (its comment and message follow), and
  `README.md`'s two smoke lines say Home. Not run (the reviewer asked for a reading-only change); checked with
  `node --check`.

- [X] T018 Fix T002 (review 3, README part): `README.md`'s routes said `/` goes to `/languages`; they list `/` (Home)
  first instead. Test: `src/app/docs.spec.ts`. (UISPEC S7's wording is fixed with the UISPEC in T026.)

- [X] T019 Fix T005 (review 4): "Changes are waiting to be published" showed while a publish was running;
  `attentionItems` leaves it out while `publish.running` is set (the Publish card says a publish is under way).
  Recorded as a clarification and in FR-004 in `spec.md`. Test: `model/homeWords.spec.ts`.

- [X] T020 Fix T005 (review 5): two apps with the same title in one language got the same link name; when a title
  repeats within a language (among app problems, or among checks), the link's accessible name also gives the app id.
  Test: `model/homeWords.spec.ts` (a colliding pair of each).

- [X] T021 Fix T007 (review 6): the readiness table's Language cell is a row header (`th scope="row"`), through a
  new `rowHeader` prop on the shared `TableCell` (other tables unchanged). Tests: `src/shared/ui/table.spec.tsx`,
  `components/HomePage.spec.tsx`.

- [X] T022 Fix T004 (review 7): each count link has `aria-describedby` pointing at its number and note, so the count
  is announced with the label. Test: `components/HomePage.spec.tsx`.

- [X] T023 Fix T001 (review 8): a comment in `src/shared/api/mock/home.ts` says the mock's Language assets answers no
  app checks while Home's mock does, so the two disagree in mock mode (the requirements mock is not reworked).

- [X] T024 Fix T001 (review 9): the "v2 Publish, in memory" doc comment in `src/shared/api/mock/revisions.ts` is back
  above `mockRevisions` (extracting `previewOf` had left it above the new helper).

- [X] T025 Fix T003 (review 10): `src/app/layout/breadcrumbs.spec.ts` checks the empty path `''` again among the
  "Not found" cases (T003 had dropped it with `/`).

- [X] T026 DEVSPEC for the review fixes: section 7.3 (no waiting item while a publish runs, app ids in repeated link
  names, the counts' descriptions, the row header, the percentage), section 27 (the mock's Home and Language assets
  differ), the smoke check's "Home loads"; v0.21.

- [X] T027 UISPEC for the review fixes: S35 (no waiting item while a publish runs, app ids in repeated link names,
  counts announced, the Language row header) and S7's route line (review 3); v0.16.

- [X] T028 TESTSPEC for the review fixes: the inventory recounted (2386 blocks), the Home, home words, table, docs and
  breadcrumb rows, the smoke row's Home heading (review 2), and the gates at `c7a3e40` (5660 tests); v0.21.

- [X] T029 `test-plan.md` for the review fixes: the new edge cases and the gates at `c7a3e40`.

## Phase 2: User Story 5 - Home is where the CMS starts (P1)

**Goal**: `/` shows Home; Home is the first menu item. **Independent test**: sign in; check the address, the menu and
the breadcrumb.

- [X] T002 [US5] Add the Home page at `/` (lazy section `src/features/home`, `HomePage` with its heading, header
  links "Upload content" and "Go to Publish", loading, failure with "Try again", and the empty state with no
  languages); `src/app/routes.tsx` drops the `/` redirect; `lazyPages.ts`, `sectionLoaders.ts` and
  `src/build/prefetchManifest.ts` list it; `a11y.spec.tsx` checks `/` for each role; the landing tests in
  `App.spec.tsx` and `signInLanding.spec.tsx` expect Home at `/`. Tests: `components/HomePage.spec.tsx`.
- [X] T003 [US5] Add "Home" to the menu: an unlabelled first group in `src/features/auth/model/permissions.ts`
  (research R3), shown without a label by `src/app/layout/SideNav.tsx` and matched only at `/`; the breadcrumb is the
  single crumb "Home" (`breadcrumbs.ts`); prefetch lists `/`. Tests: `permissions.spec.ts`, `SideNav.spec.tsx`,
  `breadcrumbs.spec.ts`, `navLabels.spec.tsx`, `prefetch.spec.ts`.

## Phase 3: User Story 2 - The four counts (P1)

- [X] T004 [US2] Show the four counts with their notes and links (`model/homeWords.ts` `countCards`,
  `components/HomeCounts.tsx`); a language whose library couldn't be read is said in the missing-audio note. Tests:
  `model/homeWords.spec.ts`, `components/HomePage.spec.tsx`.

## Phase 4: User Story 1 - What needs attention (P1)

- [X] T005 [US1] Show "Needs attention": the publish item, each app that can't be published with its problems in
  words, each short or failed check, each language's UI text gaps, or "Nothing needs attention right now."; each with
  a link of its own name to the page that fixes it (spec clarifications) (`model/homeWords.ts` `attentionItems`,
  `components/AttentionList.tsx`). Tests: `model/homeWords.spec.ts`, `components/HomePage.spec.tsx`.

## Phase 5: User Story 3 - The next publish (P2)

- [X] T006 [US3] Show the Publish card: the live revision (or nothing live), a running publish, the pending line or
  why the preview isn't available, and "See the preview" (`model/homeWords.ts` `publishLines`,
  `components/PublishCard.tsx`). Tests: `model/homeWords.spec.ts`, `components/HomePage.spec.tsx`.

## Phase 6: User Story 4 - Language readiness (P2)

- [X] T007 [US4] Show the readiness table with its cells in words where there is no number (failed parts, English,
  left out of the audit, zero totals, no apps to check), percentages rounded down with a bar hidden from assistive
  tech, and "All languages" (`model/homeWords.ts` `readinessCells`, `components/ReadinessTable.tsx`). Tests:
  `model/homeWords.spec.ts`, `components/HomePage.spec.tsx` (jest-axe in light and dark).

## Phase 7: Documents (one commit each)

- [X] T008 PRD: R-51 delivered by the new `home` feature (section 4 table and range), trace targets, version, change
  log, in `docs/specs/PRD.md`.
- [X] T009 DEVSPEC: route `/` and the menu (sections 7, 7.1), `CmsApi.home` (8.1, 8.6), a new section for the Home
  page, the mock (27), in `docs/specs/DEVSPEC.md`.
- [X] T010 UISPEC: a new screen S35 Home (states, parts, wording), the sidebar and breadcrumb (3.2, 3.3), the
  redirects (6.2), the visibility matrix (9), in `docs/specs/UISPEC.md`.
- [X] T011 TESTSPEC: inventory counts, the new files and rows, R-51 coverage, the accessibility URL and the
  end-of-branch gate numbers, in `docs/specs/TESTSPEC.md`.
- [X] T012 CHANGELOG: the Home page under `## [Unreleased]`, in `CHANGELOG.md`.
- [X] T013 Test plan: `specs/111-home-page/test-plan.md` from `.specify/templates/test-plan-template.md` with the
  traceability matrix and the gate results.

## Dependencies

- T001 before everything; T002 before T003 to T007; T004 to T007 touch the same page and model files, so they run in
  order; T008 to T013 after the code, T011 and T013 after the full gate.

## Parallel opportunities

- None worth taking: the stories share `HomePage.tsx` and `homeWords.ts`. Documents T008 to T010 are independent of
  each other.

## Implementation strategy

- MVP: T001 to T005 (route, menu, counts, the attention list). T006 and T007 complete the page as designed.
