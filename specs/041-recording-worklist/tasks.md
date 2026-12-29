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

- [X] T010 The page seen in a headless browser at desktop and phone widths, light and dark; the full `verify`;
  `test-plan.md` and the TESTSPEC section 7 entry (fragment `41-testspec-7.md`).

## Phase 7: The reviews' findings (2026-12-29)

- [X] T011 The API's contract after its review: `pendingDraft` per recording and `short` per game, in the client, the mock,
  the fixture, the snapshot and the page ("212 more").
- [X] T012 M1: a dialog closed after a failed attempt reads the list again.
- [X] T013 M2: a sound's label is shown as text in the language's script, its IPA in brackets.
- [X] T014 M3: "Showing X of N" is always shown and announced, and never for the view before.
- [X] T015 L1: the file and the note keep still while a recording uploads.
- [X] T016 L2: a failed request is not a fault of the file field.
- [X] T017 L5: the recording just saved has no "Upload" while the list is read again.
- [X] T018 L6: "Uploading…" is announced.
- [X] T019 L8: the mock sorts as the API and refuses a bad `type`, `limit` or `offset`.
- [X] T020 API L3: after an upload the list is read from its first page.
- [X] T021 L9: the paths without a test; `/library/worklist` in the reviewer's redirects.
- [X] T022 The living documents: PRD, UISPEC (with L4 and the stale sentence of 7.2), DEVSPEC, TESTSPEC, `CHANGELOG.md`.
- [X] T023 The full `verify` again; `test-plan.md` and the entry in `41-testspec-7.md`.

## Phase 8: The second review's findings (2026-12-30)

- [X] T024 4: the contract snapshot from the API branch's head (`71ddfb97`), done in the merge of `develop`, whose web half
  of Git Issue #178 has the audit fixture's `access`.
- [X] T025 6: in the mock too, a rule that only warns about a missing recording does not need it.
- [X] T026 1: "Up to 15 more", as `short` is an upper bound.
- [X] T027 2: the upload's status region is there from the start, so "Uploading…" is announced.
- [X] T028 8: the note is read-only while a recording uploads.
- [X] T029 The living documents.
- [X] T030 The full `verify` again; the entry in `41-testspec-7.md`.
- [ ] T031 `develop` with #181, #178, #40 and #182 merged in: the full `verify` again; the entry in `41-testspec-7.md`.

## Dependencies and strategy

T001 → T002 → T003 → T004 → T005 to T010 → T011 to T031. No two tasks run in parallel. T001 to T003 alone are a releasable slice.
