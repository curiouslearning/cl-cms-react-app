---
description: "Tasks for Git Issue 170: language version panel fixes"
---

# Tasks: Language version panel: wrong-language draft and choices (Git Issue #170)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY. Each task's `it(...)` cases are written first and seen failing before the task's code.

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(170-version-panel-fixes): <TaskID>
  <summary>`, body `Spec: specs/170-version-panel-fixes/tasks.md#<TaskID>`,
  `Part of curiouslearning/cl-cms-express-api#170`, `Gates (fast mode): …`, then the `Co-Authored-By` trailer.
- Source comments say "Git Issue 170", never "#" and the number.

## Phase 1: User Story 1, the draft is for the language checked

- [X] T001 [US1] The create sends the request that was checked, a late answer is dropped, the fields are disabled while
  creating (FR-001, FR-002): `src/features/apps/versions/LanguageVersionPanel.tsx` and its spec.

## Phase 2: User Story 2, choose the item

- [X] T002 [US2] `LanguageVersionChoice` and `LanguageVersionInput.choices`, sent when given (FR-003):
  `src/shared/api/types.ts`, `http/apps.ts`, `http/apps.spec.ts`.
- [X] T003 [US2] The mock takes choices as the API does (FR-003): `src/shared/api/mock/languageVersion.ts` and its spec.
- [X] T004 [US2] A picker per distinct item that needs a choice, and the create with the choices (FR-004 to FR-007, the
  pickers' part of FR-002): `src/features/apps/model/languageVersion.ts`, `versions/LanguageVersionPanel.tsx` and
  their specs. Depends on T001, T002, T003.

## Phase 3: Polish

- [X] T005 PRD: R-57's note; fragment `170-prd.md`.
- [X] T006 DEVSPEC: section 20.3 and the mock's rules; fragment `170-devspec.md`.
- [X] T007 UISPEC: S19; fragment `170-uispec.md`.
- [X] T008 TESTSPEC: the per-section counts and checks of the touched spec files; fragment `170-testspec.md`.
- [X] T009 `CHANGELOG.md` under Unreleased.
- [X] T010 `test-plan.md`.

## Phase 4: Review findings

The independent review approved with nits: one medium (M1), five low (L1 to L5). Each is its own task and commit.

- [X] T011 Fix T001 (review M1; older than this branch): a create that answered after the editor had left the page
  opened the draft and pulled them back. The panel knows whether it is still shown; once it is not, the page says the
  draft was stored and does not navigate. Test: `ContentFormPage.spec.tsx`.
- [X] T012 Fix T004 (review L1): two candidates, or two source items of one kind, that read alike could not be told apart
  in the selects. A repeated name gets its position, "c /k/ (1 of 2)". Tests: `languageVersion.spec.ts`, and the names in
  `LanguageVersionPanel.spec.tsx`.
- [X] T013 Fix T004 (review L2): a create that stored nothing showed a new result with no word of why. The result now
  says "The draft was not created: the library changed since the check." Test: `LanguageVersionPanel.spec.tsx`.
- [X] T014 Fix T004's tests (review L3): nothing checked that the choices outlive a refused create, and the next create's
  choices were only counted. `LanguageVersionPanel.spec.tsx` refuses a create with a 422, checks again and finds the
  choices (it fails with the choices emptied on a refusal), and compares both pairs sent.
- [X] T015 Fix the spec folder (review L4): plan.md named a function, `leftToChoose`, that was never built.
- [X] T016 Fix T004 (review L5): during a second check of the same language the pickers stayed open, and its answer took
  the focus off a select mid-choice. They are disabled while any request runs. Test: `LanguageVersionPanel.spec.tsx`.
- [X] T017 Fix T008 (found while closing the review): TESTSPEC section 25's total was 17 short before this branch, and the
  branch had added to the wrong number. Its rows were right; the total is now their sum, 417.
