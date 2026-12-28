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

- [ ] T001 [US1] The create sends the request that was checked, a late answer is dropped, the fields are disabled while
  creating (FR-001, FR-002): `src/features/apps/versions/LanguageVersionPanel.tsx` and its spec.

## Phase 2: User Story 2, choose the item

- [ ] T002 [US2] `LanguageVersionChoice` and `LanguageVersionInput.choices`, sent when given (FR-003):
  `src/shared/api/types.ts`, `http/apps.ts`, `http/apps.spec.ts`.
- [ ] T003 [US2] The mock takes choices as the API does (FR-003): `src/shared/api/mock/languageVersion.ts` and its spec.
- [ ] T004 [US2] A picker per distinct item that needs a choice, and the create with the choices (FR-004 to FR-007, the
  pickers' part of FR-002): `src/features/apps/model/languageVersion.ts`, `versions/LanguageVersionPanel.tsx` and
  their specs. Depends on T001, T002, T003.

## Phase 3: Polish

- [ ] T005 PRD: R-57's note; fragment `170-prd.md`.
- [ ] T006 DEVSPEC: section 20.3 and the mock's rules; fragment `170-devspec.md`.
- [ ] T007 UISPEC: S19; fragment `170-uispec.md`.
- [ ] T008 TESTSPEC: the per-section counts and checks of the touched spec files; fragment `170-testspec.md`.
- [ ] T009 `CHANGELOG.md` under Unreleased.
- [ ] T010 `test-plan.md`.
