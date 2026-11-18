---

description: "Tasks for spec 018, game asset requirements (front end)"
---

# Tasks: Game asset requirements (front end)

**Jira**: [CLT-129](https://curiouslearning.atlassian.net/browse/CLT-129)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/game-asset-requirements-contract.md](contracts/game-asset-requirements-contract.md), [quickstart.md](quickstart.md)

**Prerequisites**: plan.md and spec.md. Branch `clt-129` from `main` (`53a0fa5`). Front end only: the API
implements the same contract (spec 027), so this work is built against the mock API first.

**Tests**: the constitution makes them mandatory (Principle III). Each task's specs are written first and seen to fail,
then the task's code makes them pass, and both land in the task's one commit, so `npm run verify` is green at every
commit. Every acceptance scenario of spec.md maps to an `it(...)`.

**Organization**: by user story. Every task names the POC files (`poc/clt-129-asset-requirements`) whose code it reuses.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US6)

One commit per task: its specs, its code and its `[X]`; `npm run verify` passes before each (in Docker:
`node:22-bookworm-slim`, repo mounted). Subject `<type>(018-game-asset-requirements): <TaskID> <summary>`, body
`Spec: specs/018-game-asset-requirements/tasks.md#<TaskID>`, trailer `Refs: CLT-129`. `[P]` tasks may be built in
parallel, but each is its own commit, in order.

---

## Phase 1: Setup

- [X] T001 Spec artifacts: `specs/018-game-asset-requirements/` (spec, plan, research, data model, quickstart, contract,
  tasks, checklist), one `docs(018-game-asset-requirements)` commit.

---

## Phase 2: Foundational (the API client; blocks every story)

- [ ] T002 Types and the HTTP client (FR-025).
  - **Specs first**: `src/shared/api/http/requirements.spec.ts`: each of the nine calls hits the contract's route for
    a game and for a book (`/cores/{book}`), with the language as `?language=` and the save body `{ note, rules,
    baseRevision }`; contract-shaped bodies decode; an unknown source, status, origin or check type is refused; a
    missing `allMustPass`, `replaces`, `note` or `measured` reads as false, false, null, null; `no-requirements`
    decodes. `createHttpApi.spec.ts`: the requirements routes.
  - **Add**: the `Requirement*` types in `types.ts`, `RequirementsApi` in `CmsApi.ts`, `http/requirements.ts`, the
    wiring in `http/createHttpApi.ts` and `sessionGuard.ts` (POC: as they are).

- [ ] T003 The mock API (FR-027).
  - **Specs first**: `src/shared/api/mock/createMockApi.spec.ts`: a list's first version is active, a later one waits,
    a ZIP's never activates itself; a stale `baseRevision` is refused; activation logs the previous version; a check
    with no list answers `no-requirements`; an unknown language and a book never uploaded are not found; a book's list
    replaces and adds rules with `replaces`; import saves nothing for rules equal to a version; every rule reports 0
    matching items.
  - **Add**: `mock/requirements.ts`, the wiring in `mock/createMockApi.ts`; the import decodes its rules instead of
    casting them (POC: `mock/requirements.ts`).

---

## Phase 3: User Story 1 - See what a language has and lacks (P1) 🎯 MVP

**Goal**: anyone signed in sees, per rule, what a language has and lacks for a game or book.

**Independent Test**: `RequirementsPage.spec.tsx` against the mock API.

- [ ] T004 [P] [US1] The requirements model (FR-007, FR-024).
  - **Specs first**: `model/requirements.spec.ts`: the three paths with and without a book and `?from`; `scopeName`;
    `describeChecks`, `describeNeeded`, `describeFilter`, `describeFailure` (no recording, characters, stones, not
    split yet); `describeOrigin` ("Game", "Book: replaces the game's rule", "Book: added"); `uploadedBooks` (once per
    book, by title, slug order); `waitingVersion` (newest ZIP version above the active one, none when the newest is
    active or not from a ZIP).
  - **Add**: `src/features/requirements/model/requirements.ts` (paths, labels, descriptions, `uploadedBooks`,
    `waitingVersion`; POC: as it is, with its spec).

- [ ] T005 [US1] The results page and its route (FR-001 to FR-009).
  - **Specs first**: `components/RequirementsPage.spec.tsx`: US1 scenarios 1 to 9: the Content versions button; the
    three selects, the address, a game clearing the book; the header's language, its changes, and `?language=` winning;
    the two no-list notes, with and without the admin hint; the badge, the lists line and the table's columns; From
    labels; Show N / Hide N with `aria-expanded` and the item descriptions; "(not uploaded)" and the API's errors; the
    buttons by role.
  - **Add**: `components/RequirementsPage.tsx`, `components/RequirementTables.tsx` (`CheckResultTable`), `index.ts`,
    the lazy route in `src/app/routes.tsx`, `lazyPages.ts`, `sectionLoaders.ts`, the button in `InventoryPage.tsx`
    (POC: as they are).

---

## Phase 4: User Story 2 - Admins edit a list in the builder (P1)

**Goal**: an admin edits and saves a list as a new version.

**Independent Test**: `RequirementsBuilderPage.spec.tsx` against the mock API.

- [ ] T006 [P] [US2] Rule drafts (FR-012, FR-014, FR-015).
  - **Specs first**: `model/requirements.spec.ts`: `emptyDraft`; `draftOf` and `ruleOf` round-trip every check;
    `ruleOf` drops a tag and stones for non-words, `allMustPass` when false, and trims; `draftProblems` refuses an
    empty or non-whole minimum and limits that aren't empty or 1 or more; `requirementsFile`.
  - **Add**: `RuleDraft`, `emptyDraft`, `draftOf`, `draftProblems`, `ruleOf`, `requirementsFile` in
    `model/requirements.ts` (POC: as they are).

- [ ] T007 [US2] The builder: start, rules, save and the leave guard (FR-010 to FR-017, FR-019).
  - **Specs first**: `components/RequirementsBuilderPage.spec.tsx`: US2 scenarios 1 to 9: a non-admin is refused; the
    start line for a version (`?from`, Active, Latest, the link to the active version, "No version is active yet."),
    the built-in draft and an empty list; every field and button by its label or name; Add rule; the number-field
    errors with `aria-invalid` and the blocked buttons; save toasts and the versions page; a refused save keeps the
    edits and shows the API's message; the discard dialog on the page's links (Cancel stays, Discard leaves) and the
    `beforeunload` warning; the book's description.
  - **Add**: `components/RequirementsBuilderPage.tsx`, its admin route; the selects narrow their value with a type
    guard over the option lists instead of a cast (POC: the page).

---

## Phase 5: User Story 3 - Versions, activation and the change log (P2)

- [ ] T008 [US3] The versions page (FR-020, FR-021).
  - **Specs first**: `components/RequirementVersionsPage.spec.tsx`: US3 scenarios 1 to 6: the table and its labels;
    Show rules / Hide rules with `aria-expanded` and the rules table; Activate's dialog text, the toast and the reload,
    no Activate for others; the change log lines and "Nothing yet."; "No versions saved yet." with the game's note; the
    header buttons by role.
  - **Add**: `components/RequirementVersionsPage.tsx`, `RulesTable` in `RequirementTables.tsx`, the route (POC: as
    they are).

---

## Phase 6: User Story 4 - Dry run (P2)

- [ ] T009 [US4] The dry run in the builder (FR-018).
  - **Specs first**: `RequirementsBuilderPage.spec.tsx`: the card's text; the language select named "Dry-run
    language" starts at English; Run dry run shows the result table and saves nothing; an API refusal shows its
    message.
  - **Add**: the Dry run card in `RequirementsBuilderPage.tsx` (POC: as it is).

---

## Phase 7: User Story 5 - Download and import a file (P2)

- [ ] T010 [US5] Download and import (FR-022).
  - **Specs first**: `RequirementsBuilderPage.spec.tsx`: Download builds `asset-requirements.json` with
    `{ formatVersion: 1, note, rules }`; Import a file shows "Imported as version N, now active", "Same rules as
    version N: nothing saved" or "That file is not JSON", and opens the versions page after an import.
  - **Add**: `download` and `importFile` in `RequirementsBuilderPage.tsx` (POC: as they are).

---

## Phase 8: User Story 6 - What became of a ZIP's file (P3)

- [ ] T011 [P] [US6] Engine and core uploads return the notice (FR-026).
  - **Specs first**: `http/uploads.spec.ts`: an engine and a core upload resolve to `{ item, requirements }`;
    `requirements` is null when the server sends none; each outcome decodes; an unknown outcome is refused; a language
    pack still resolves to the item. `createMockApi.spec.ts`: mock engine and core uploads answer `{ outcome: "none" }`.
  - **Add**: `RequirementsUploadNotice` and `PackageUploadResult` in `types.ts`, `CmsApi.ts`, `http/uploads.ts`,
    `mock/catalog.ts` (POC: as they are).

- [ ] T012 [US6] The upload cards' note (FR-023).
  - **Specs first**: `uploadRules.spec.ts`: `requirementsOutcome` for each outcome and for none and null;
    `requirementVersionsLink` with and without a book. `UploadCards.spec.tsx`: an engine upload whose file was saved
    keeps "saved as version 3" with the "Requirement versions" link; a refused book file shows an alert without the
    link; a ZIP without a file shows no note.
  - **Add**: `requirementsOutcome`, `requirementVersionsLink` in `uploadRules.ts`; `RequirementsNote` in
    `UploadCards.tsx` (POC: as they are).

- [ ] T013 [US6] Waiting ZIP versions on the versions and results pages (FR-024).
  - **Specs first**: `RequirementVersionsPage.spec.tsx`: the waiting note with the uploader, for an admin and for
    others. `RequirementsPage.spec.tsx`: the game's and the book's waiting notes with their links; a failed lookup
    shows nothing.
  - **Add**: `WaitingNotice` in `RequirementVersionsPage.tsx`; the waiting lookup and notes in `RequirementsPage.tsx`
    (POC: as they are).

---

## Phase 9: Polish & Cross-Cutting Concerns

- [ ] T014 Accessibility: the three routes in `src/app/a11y.spec.tsx` (the builder as an admin, the versions page with
  the activation dialog open), zero violations.
- [ ] T015 Delivery: `CHANGELOG.md` under `## [Unreleased]` linking the spec folder; `specs/018-game-asset-requirements/test-plan.md`
  from the template (every acceptance scenario, coverage, `verify` results); a final `npm run verify`.
- [ ] T016 QA verification: an independent QA agent checks every acceptance criterion against the code and the specs,
  and re-runs `npm run verify`. Findings become new tasks (T017 onwards), one commit each.

---

## Dependencies & Execution Order

- T001 → T002 → T003 (foundation) → T004 [P], T005 (US1) → T006 [P], T007 (US2) → T008 (US3) → T009 (US4) → T010 (US5)
  → T011 [P], T012, T013 (US6) → T014 → T015 → T016.
- US4 and US5 extend the builder of US2; US6's notes need US1's and US3's pages.

## Implementation Strategy

1. The client and the mock, then US1: a read-only results page is the MVP.
2. US2 and US3 make lists editable and activatable; US4 to US6 add the dry run, files and ZIP notes.
3. Checkpoints are agent self-checks; stop and ask only on a real spec gap, contradiction or unsettled product decision.
