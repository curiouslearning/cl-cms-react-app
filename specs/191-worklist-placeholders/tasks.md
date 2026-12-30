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

- [ ] T005 PRD: what of R-63 is built; fragment `41-prd.md`.
- [ ] T006 UISPEC: S40; fragment `41-uispec.md`.
- [ ] T007 DEVSPEC: 13.2; fragment `41-devspec.md`.
- [ ] T008 TESTSPEC: the specs; fragment `41-testspec.md`.
- [ ] T009 `CHANGELOG.md`.

## Phase 4: The checks

- [ ] T010 The full `verify`; `test-plan.md` and the TESTSPEC section 7 entry (fragment `41-testspec-7.md`).

T001 → T002 → T003 → T004 → T005 to T010. No two tasks run in parallel.
