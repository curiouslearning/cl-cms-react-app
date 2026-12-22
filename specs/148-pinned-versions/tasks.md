---
description: "Tasks for Git Issue 148 (web): the web app says what the next Publish ships, the pinned versions"
---

# Tasks: The web app says what the next Publish ships: the pinned versions (Git Issue #148)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

**Tests**: MANDATORY. Each task's `it(...)` cases are written first and seen failing on the tree before the task's
code; old expectations of the newest-version rule are replaced in the same task.

## Commits

- One task = one commit with its code, its tests and its `[X]` here:
  `<type>(148-pinned-versions): <TaskID> <summary>`, body `Spec: specs/148-pinned-versions/tasks.md#<TaskID>`,
  `Part of curiouslearning/cl-cms-express-api#148`, `Gates (fast mode): …`, then the `Co-Authored-By` trailer.
- Fast mode: lint, typecheck, the touched folders' specs (Jest at two workers) and, for any change under `src/`, the
  five whole-tree specs (`src/app/styling.spec.ts`, `architecture.spec.ts`, `fonts.spec.ts`, `startup.spec.ts`,
  `indexHtml.spec.ts`). A documents-only commit: lint and `src/app/docs.spec.ts`, `indexHtml.spec.ts`,
  `architecture.spec.ts`.
- Source comments say "Git Issue 148", never "#" and the number.
- Order: the client and the mock data first, then the screens, then the mock's Publish (T006), whose sample-data
  changes reach other features' specs; the documents last.

## Phase 1: Client and mock data (US4, US5)

- [X] T001 [US4] Decode `pinnedBy` on content items (FR-001): `types.ts` (`PinningManifest`, `InventoryItem.pinnedBy`),
  `http/dto.ts` (`inventoryItem`); the mock's `toInventoryItem` gives none for now. Tests: `http/dto.spec.ts` (present,
  in order; absent reads as none; not a list, or a manifest without its language, refused); the contract fixture
  `pinnedContentItemJson` (checked against the snapshot by `contractFixtures.spec.ts`).
- [X] T002 [US5] The mock's content versions carry `pinnedBy` from its manifests (FR-005): `mock/db.ts`
  (`manifestsPinning` moves here, in the API's order; `toInventoryItem`), `mock/catalog.ts` (`inventory` and each
  upload make the language manifests first). Tests: mock `gameManifests.spec.ts` (each version's manifests in the
  API's order, none for an unpinned one; a moved pin; a new upload pinned by nothing, made before or after the first
  manifest read).

## Phase 2: Screens (US2, US3, US1)

- [X] T003 [US2] Content versions names the manifests that pin each version (FR-003): `inventory/model/pinnedBy.ts`
  (new: the badge's words and its tooltip), `ItemLine.tsx`, `InventoryPage.tsx`; `model/newestVersions.ts` and its
  spec removed. Tests: `model/pinnedBy.spec.ts` (one, two, three, more than three names); `InventoryPage.spec.tsx` (the
  mock's pinned version has its badge and an unpinned one none; no badge moves after a delete; the newest-version
  cases replaced, the delete cases on a version neither pinned nor live).
- [X] T004 [US3] The Activity library's versions table has no "Next Publish" chip (FR-004): `VersionsTable.tsx`,
  `types.ts` (`TierSummary`'s comment). Tests: `ActivityLibraryPage.spec.tsx` (the versions without a chip; the
  language tier's "Next Publish: Ships it" kept).
- [X] T005 [US1] The upload messages (FR-002): `UploadCards.tsx` (`uploadedMessage`). Tests:
  `UploadCards.spec.tsx` (engine, core content, a language pack with its language's name; none says "goes live");
  `App.spec.tsx` waits for each upload's first sentence only.

## Phase 3: The mock's Publish (US5.3)

- [X] T006 [US5] The mock's Publish ships the language manifests' pins (FR-006): `mock/revisions.ts`
  (`currentApps` from the language manifests, the live versions are the shipped pins, `newestOfEachSlot` removed,
  `previewOf(db, now)`), `mock/home.ts`, the seed's revision files by the API's app ids. Tests: mock
  `revisions.spec.ts` (a newer, unpinned upload is not live after a Publish and a moved pin is; a game switched off or
  with a problem is not shipped); the specs that read the sample data's preview, updated.

## Phase 4: Living documents (FR-007)

- [X] T007 UISPEC: S20 (the version line, AC2), S26 (the success message, AC5), S34 (the versions table, AC2);
  fragment `docs/specs/changes/148-uispec.md`.
- [X] T008 DEVSPEC: 16 (the message), 17 (the badge from `pinnedBy`), 17.1 (no chip), 26 (what goes live), 27 (the
  mock: `pinnedBy`, its Publish ships the pins); fragment `148-devspec.md`.
- [X] T009 PRD: R-53's row (Content versions names the manifests that pin a version); fragment `148-prd.md`.
- [X] T010 TESTSPEC: the per-section counts and checks of the touched spec files (sections 9, 13, 14, 22, 22.1, 24);
  fragment `148-testspec.md`.
- [X] T011 `CHANGELOG.md` under Unreleased.

## Phase 5: Review findings

The independent review found no HIGH or MEDIUM problems: 4 LOW, 4 NIT
(`F1` to `F8` below). F4 (T007's gates line names a `specs:check` that reported only the section 3 counts, before
T010's TESTSPEC fragment) is recorded in the pull request and `test-plan.md`; task commits are never amended.

- [X] T012 Fix T003 (review F1, LOW): a badge that names only three of four or more manifests lists the rest only in a `title`,
  which keyboard and touch users can't reach. It is focusable now, shows the tooltip on hover and keyboard focus
  (MUI `Tooltip`) and has the full sentence as its description, once, as `LocalTime` does (`pinnedByBadge` says
  whether every name is in the text: `allNamed`). Tests: `InventoryPage.spec.tsx` (the tooltip on hover and focus,
  the description), `model/pinnedBy.spec.ts`. UISPEC S20, DEVSPEC 17, TESTSPEC 22 and their fragments.
- [X] T013 Fix T003's tests (review F2, LOW): US2.4 was checked only on a version that was both the newest and pinned.
  `InventoryPage.spec.tsx` deletes the newest of two Zulu packs no manifest pins and checks the one left gains no
  badge. TESTSPEC 22 and its fragment.
- [X] T014 Fix T005's tests (review F3, LOW): the language-pack message's name when the upload's answer has none was
  not tested. `UploadCards.spec.tsx` answers with no `languageDisplayName` and checks the name comes from the
  languages list (and fails when that step is taken out). spec.md US1.3 says the code is only a type's fallback the
  page can't reach. TESTSPEC 24 and its fragment.
- [X] T015 Fix T003's tests (review F5, NIT): nothing checked that the badge is neutral. The new
  `components/ItemLine.spec.tsx` renders a version line with the theme and checks the badge's grey tone (it fails
  with the green one). TESTSPEC 22 and 32 and the fragment.
- [X] T016 Fix T006 (review F6, NIT): a comment in mock `languageApps.spec.ts` still said the newest packs go live;
  it says English's manifest pins them and Publish ships the pins.
- [X] T017 Fix the spec folder (review F7, NIT): spec.md's Analyze named TESTSPEC section 9, which needed no change, and
  left out 32, which T010 changed (T010's entry above keeps its words); plan.md put the decode test in
  `http/content.spec.ts` (it is in `http/dto.spec.ts`) and its accessibility line predates T012.
- [X] T018 Record the rule for review F8 (NIT): two manifests with one name read alike on the badge, names only, as
  the "can't be deleted" message does; no code. spec.md (Edge Cases, Decisions), UISPEC S20 and its fragment.

## Phase 6: Results

- [X] T019 `test-plan.md` (the traceability matrix with the review's cases, the full run's results and coverage, review
  finding F4) and the TESTSPEC section 7 fragment `148-testspec-7.md`, with a line in `148-testspec.md`: the full
  run's counts, no commit id.
- [X] T020 Fix T019: the full run on T019's head gave branch coverage 87.19%, the measuring run on the same code 87.21%.
  Two branches in `src/features/apps/editor` (not touched here) are covered or not by the tests' timing, so
  `test-plan.md` and `148-testspec-7.md` give the range 87.19% to 87.21% with the reason; every other figure was equal.
- [X] T021 State each decision of the feature as the rule it follows, with no name or discussion date: spec.md (the
  Issue line, Edge Cases, the clarify answers' heading, Decisions, Analyze), research.md (R2, R4), plan.md (IV), the
  checklist, this file (the review's paragraph, T018), test-plan.md (edge case, sign-off), UISPEC S20 and DEVSPEC 16
  with the UISPEC fragment's second line, and the comments of `UploadCards.tsx` (`uploadedMessage`) and
  `model/pinnedBy.ts` (`NAMED`). No behaviour changes.
- [X] T022 Fix T021: the test plan's sign-off keeps the team's format, "Claude (agent)", as the team's test plans give it
  (T021's entry above keeps its words).
