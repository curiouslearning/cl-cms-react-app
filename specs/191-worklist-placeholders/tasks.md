---
description: "Tasks for Git Issue 41, slice 3 (web): items still to be created"
---

# Tasks: Items still to be created on the worklist (Git Issue #41, web)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY, written first and seen failing. One task = one commit with its `[X]`:
`<type>(191-worklist-placeholders): <TaskID> <summary>`, body `Spec: specs/191-worklist-placeholders/tasks.md#<TaskID>` and
`Gates (fast mode): …`.

## Phase 1: Foundational

- [X] T001 The API client and the mock answer `toCreate`: types, decoder, contract snapshot and fixture, `mock/worklist.ts`.
  Tests: `mock/worklist.spec.ts`, `http/library.spec.ts`, `contractFixtures.spec.ts`.
- [X] T002 [US2] `AddAssetDialog` takes the tags to start with, a note and what to do after an unsaved recording, and is
  exported by the library. Tests: `AddAssetDialog.spec.tsx`.

## Phase 2: User Stories 1 and 2 (P1)

**Independent test**: `npx jest src/features/worklist`.

- [X] T003 [US1] The lines in the table, the count and the empty states. Tests: `model/toCreate.spec.ts`,
  `WorklistPage.spec.tsx`.
- [X] T004 [US2] "Add" on a line. Tests: `WorklistPage.spec.tsx`.

## Phase 3: The documents (fragments in `docs/specs/changes/`)

- [X] T005 PRD: what of R-63 is built; fragment `41-prd.md`.
- [X] T006 UISPEC: S40; fragment `41-uispec.md`.
- [X] T007 DEVSPEC: 13.2; fragment `41-devspec.md`.
- [X] T008 TESTSPEC: the specs; fragment `41-testspec.md`.
- [X] T009 `CHANGELOG.md`.

## Phase 4: The checks

- [X] T010 The full `verify`; `test-plan.md` and the TESTSPEC section 7 entry (fragment `41-testspec-7.md`).

## Phase 5: The independent review's findings (one commit each)

- [X] T011 M1: the mock's `upTo` leaves out texts that are too long, as the API does; the contract snapshot. Tests:
  `mock/worklist.spec.ts`.
- [X] T012 L1: the "Add" dialog is busy for the whole create. Tests: `AddAssetDialog.spec.tsx`, `WorklistPage.spec.tsx`.
- [X] T013 L3: a tag with a comma in it is a known gap (`spec.md`, UISPEC S40).
- [X] T014 L4: the comment on `RecordingWorklist` in `types.ts`.
- [X] T015 L5: an answer without `toCreate` reads as none. Tests: `http/library.spec.ts`.
- [X] T016 L6: DEVSPEC 13.2 on closing the dialog.
- [X] T017 L7: why a game's "Items not in the library" can differ from the lines. Tests: `WorklistPage.spec.tsx`.
- [X] T018 The full `verify` again; the TESTSPEC section 7 entry.

T001 → T002 → T003 → T004 → T005 to T010 → T011 to T018. No two tasks run in parallel.
- [X] T018 Second review L1: the note under the games table says which number is which (`WorklistGames.tsx`, its test, UISPEC S40)
