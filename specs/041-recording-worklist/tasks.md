---
description: "Tasks for Git Issue 41 (web): recording worklist page"
---

# Tasks: Recording worklist page (Git Issue #41, web)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

**Tests**: MANDATORY, written first and seen failing.

## Commits

One task = one commit with its code, its tests and its `[X]`: `<type>(041-recording-worklist): <TaskID> <summary>`, body
`Spec: specs/041-recording-worklist/tasks.md#<TaskID>` and `Gates (fast mode): …`. Source comments say "Git Issue 41".

## Phase 1: Foundational

- [X] T001 The client: `Worklist` types in `src/shared/api/types.ts`, `LibraryApi.worklist`, `http/library.ts`,
  `mock/worklist.ts`, a fixture and the refreshed contract snapshot. Tests: `http/library.spec.ts`,
  `http/createHttpApi.spec.ts`, `src/test/contractFixtures.spec.ts`, `mock/worklist.spec.ts`.

## Phase 2: User Story 1 - the list (P1)

**Independent test**: `npx jest src/features/worklist`.

- [X] T002 [US1] `src/features/worklist`: the page with its rows, filters, pages and states (`WorklistPage.tsx`,
  `WorklistTable.tsx`, `model/worklistParams.ts`), its route, lazy page and loader, and the link in
  `LibraryHeader.tsx`. Tests: `WorklistPage.spec.tsx`, `worklistParams.spec.ts`, `LibraryPage.spec.tsx`, `src/test/a11y.tsx`.

## Phase 3: User Story 2 - the upload (P1)

- [X] T003 [US2] `UploadRecordingDialog.tsx` and the row's buttons, for editors. Tests: `UploadRecordingDialog.spec.tsx`,
  `WorklistPage.spec.tsx`.

## Phase 4: User Story 3 - the games (P2)

- [X] T004 [US3] `WorklistGames.tsx`: what each game still needs. Tests: `WorklistPage.spec.tsx`.

## Phase 5: The documents (fragments in `docs/specs/changes/`)

- [X] T005 PRD: the web row of R-63; fragment `41-prd.md`.
- [X] T006 UISPEC: S40, the library's link, the routes and the visibility matrix; fragment `41-uispec.md`.
- [X] T007 DEVSPEC: the route, the client, the feature; fragment `41-devspec.md`.
- [X] T008 TESTSPEC: the page's specs; fragment `41-testspec.md`.
- [X] T009 `CHANGELOG.md`.

## Phase 6: The checks

- [ ] T010 The page seen in a headless browser at desktop and phone widths, light and dark; the full `verify`;
  `test-plan.md` and the TESTSPEC section 7 entry (fragment `41-testspec-7.md`).

## Dependencies and strategy

T001 → T002 → T003 → T004 → T005 to T010. No two tasks run in parallel. T001 to T003 alone are a releasable slice.
