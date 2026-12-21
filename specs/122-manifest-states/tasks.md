---

description: "Tasks for spec 122, manifest states and promote (web)"
---

# Tasks: Manifest states and promote, web (Git Issue #122)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `122-manifest-states-web` from `origin/develop` (`9a3541c`); the API contract of API pull
request #156 (`docs/openapi.yaml`, read only).

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run and seen failing, then
pass on the task's tree.

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(122-manifest-states): <TaskID> <summary>`,
  body `Spec: specs/122-manifest-states/tasks.md#<TaskID>`, `Refs curiouslearning/cl-cms-express-api#122` and
  `Gates (fast mode): …`.
- Fast mode: lint, typecheck, the touched folders' specs (`npx jest --maxWorkers=2 <folder>`) and, for any change under
  `src/`, the five whole-tree specs.
- Source comments say "Git Issue 122", never "#" and the number.

## Phase 1: Foundational (client and mock)

- [X] T001 Decode the manifest state: `GameManifestState` and `GAME_MANIFEST_STATES` in `types.ts`, `state` on
  `GameManifestSummary`; the HTTP decoder; the contract snapshot refreshed from API pull request #156 and the fixtures
  given `state`; the mock's `GameManifestRecord.state`, `MockDb.manifestChangeOver` and the seed's states (Haitian
  Creole QA, Hindi and Zulu Development, the rest Production; later ones Development; new manifests Development);
  409 `MANIFEST_IN_QA` on every manifest write and on the Apps tab's writes. Tests: `http/gameManifests.spec.ts`,
  `mock/gameManifests.spec.ts`, `mock/languageApps.spec.ts`, `contractFixtures.spec.ts`.
- [X] T002 Add `promote` and `demote` to `GameManifestsApi`: HTTP (`POST …/promotion`, `/demotion` with
  `{ expectedVersion }`) and mock (state, version, cross-check with `details.games`, `NOTHING_TO_PROMOTE`; version
  unchanged). Tests: `http/gameManifests.spec.ts`, `mock/gameManifests.spec.ts`, `createHttpApi.spec.ts`.
- [X] T003 [US4][US5] Publish follows the states: `RevisionDropReason` gains `manifest-in-development` (Publish and
  Home decoders), the preview's words; the mock's Publish skips Development language manifests and moves published QA
  ones to Production. Tests: `http/revisions.spec.ts`, `mock/revisions.spec.ts`, `publish/model/previewWords.spec.ts`.

## Phase 2: User Story 1 - See the state (P1)

- [X] T004 [US1] State chips in the list and the header: `model/manifestStates.ts` `stateLabel`; `ManifestList` and
  `ManifestPage`. Tests: `model/manifestStates.spec.ts`, `ManifestsPage.spec.tsx`, `ManifestPage.spec.tsx`.

## Phase 3: User Story 2 - Promote and move back (P1)

- [X] T005 [US2] "Promote to QA" and "Move back to Development" for editors, each confirmed; success shows the
  manifest, reads the list, toasts and moves focus to the other action; refusals in the panel (the cross-check list,
  nothing to promote, any other); stale-state refusals read again; axe with each confirmation open. Tests:
  `model/manifestStates.spec.ts`, `ManifestPage.spec.tsx`.

## Phase 4: User Story 3 - QA cannot be changed (P1)

- [X] T006 [US3] A manifest in QA offers no change and says why; `MANIFEST_IN_QA` on a change reads it again; the
  language manifest's note per state. Tests: `model/manifestStates.spec.ts`, `ManifestPage.spec.tsx`.

## Phase 5: Living documents and delivery

- [X] T007 UISPEC: S36 and S37 (the chips, the actions, the refusals, QA locked, the notes), S27 (the drop reason);
  fragment `docs/specs/changes/122-uispec.md`.
- [X] T008 DEVSPEC: section 7.4 (state, promote, demote, the mock) and the API client and mock sections; fragment
  `docs/specs/changes/122-devspec.md`.
- [X] T009 TESTSPEC: the per-section rows and counts of the specs this branch changed; fragment
  `docs/specs/changes/122-testspec.md`.
- [X] T010 PRD: R-55 delivered by `manifests`, the R-52 note; fragment `docs/specs/changes/122-prd.md`.
- [X] T011 `CHANGELOG.md` under Unreleased, and `test-plan.md` from the template.

## Phase 6: Review findings

- [X] T012 Fix T005: the promote and move back confirmations claim only what is agreed (how QA builds of the parent app
  read QA files is not): "it is ready for QA testing" and "it is no longer in QA testing". Tests:
  `model/manifestStates.spec.ts`; UISPEC S36 and S37 text.
- [X] T013 Fix T002 and T005: the API answers promote and move back without the per-game checks, so the mock's answers
  leave them out (`check: null`) and the page reads the manifest again after a state change instead of showing the
  write's answer, which would blank the check chips and the cross-check notice. Tests: `mock/gameManifests.spec.ts`,
  `ManifestPage.spec.tsx`.
- [X] T014 Fix T005: a refusal shown in the panel clears when the next change starts (the start of the write), not only
  when a promote or move back is confirmed or a write succeeds. Test: `ManifestPage.spec.tsx`.
- [X] T015 Fix T005 and T006: "the next Publish ships it" is untrue for a draft or retired language, and the page does
  not know the language's status, so the promote confirmation and the language manifest's notes say "once the language
  is Active". Tests: `model/manifestStates.spec.ts`; UISPEC S36 and S37 text.
- [X] T016 Fix T009: the TESTSPEC's R-55 coverage row follows R-53 (section 32), and the rows and counts of the
  specs T013 and T014 added to are brought up to date.
