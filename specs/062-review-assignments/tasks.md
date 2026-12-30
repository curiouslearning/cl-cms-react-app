---
description: "Tasks for Git Issue 62 (web): review assignments and checklists, slice 1"
---

# Tasks: Review assignments and checklists (Git Issue #62, web, slice 1)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY, written first and seen failing.

## Commits

One task = one commit with its code, its tests and its `[X]`: `<type>(062-review-assignments): <TaskID> <summary>`, body
`Spec: specs/062-review-assignments/tasks.md#<TaskID>` and `Gates (fast mode): …`. Source comments say "Git Issue 62".
They are T012 to T021 of the API repository's `specs/062-review-assignments/tasks.md`.

## Phase 1: Foundational

- [X] T001 The client: the types, `ReviewAssignmentsApi`, `http/reviewAssignments.ts`, `mock/reviewAssignments.ts` with two
  sample assignments, the session guard, `invalidFieldOf`, fixtures and the refreshed contract snapshot; the audit log's
  kind of record "Review assignments". Tests: `http/reviewAssignments.spec.ts`, `mock/reviewAssignments.spec.ts`,
  `contractFixtures.spec.ts`, `createHttpApi.spec.ts`, `entryText.spec.ts`. (FR-006, FR-008)

## Phase 2: User stories

- [X] T002 [US3] The list page S42: menu item, route, chunk, icon, prefetch; the filters in the address, the states and
  the progress in words. Tests: `AssignmentsPage.spec.tsx`, `assignmentParams.spec.ts`, `assignmentWords.spec.ts`, the
  shell's specs, `src/test/a11y.tsx`. (FR-001, FR-002, FR-004)
- [X] T003 [US1] "New assignment" on S42; the review statuses' words move to `src/shared/lib/reviewLabels.ts`. Tests:
  `AssignmentsPage.spec.tsx`. (FR-003, FR-007)
- [X] T004 [US2] [US3] The checklist page S43: the items, the current one with its recordings, the answers, "Save and
  next", a changed item loaded again, read only for everyone else. Tests: `AssignmentPage.spec.tsx`, `answers.spec.ts`.
  (FR-005, FR-006, FR-007)
- [X] T005 [US4] Change and cancel on S43. Tests: `AssignmentPage.spec.tsx`. (FR-003, FR-007)

## Phase 3: The documents and the browser check

- [X] T006 `docs/specs/UISPEC.md`: S42, S43, the menu, the audit log's kind, confirmations, wording, the visibility
  matrix, with `docs/specs/changes/62-uispec.md`
- [X] T007 `docs/specs/PRD.md`: the web row of R-65, with `62-prd.md`
- [X] T008 `docs/specs/DEVSPEC.md`: the routes, the client, section 13.3, with `62-devspec.md`
- [X] T009 `docs/specs/TESTSPEC.md`: the new spec files, with `62-testspec.md`
- [X] T010 `CHANGELOG.md` and `specs/062-review-assignments/test-plan.md`, with what the browser check showed (FR-009)
- [X] T011 The full gates' results: `docs/specs/changes/62-testspec-7.md` and `test-plan.md` section 6

## Phase 4: The first independent review

One High, six Medium and eight Low findings on the web half. Paths are under `src/features/review-assignments/`.

- [X] T012 (High) "All review assignments" asks before it discards answers not saved, through `useLeaveGuard()`, and leaves
  modified clicks alone. Tests: `AssignmentPage.spec.tsx`, inside `UnsavedChangesProvider`. (US2)
- [X] T013 (Low 1) `FormDialog` and the titled panel move to `src/shared/ui` and serve Groups, Manifests and this feature.
  Tests: `form-dialog.spec.tsx`, `titled-panel.spec.tsx`, `ManifestsPage.spec.tsx`.
- [X] T014 (Medium 6) The focus goes to the assignment's `h2` after it was cancelled, after it was made, and when a refused
  save makes the page read only. Tests: `AssignmentPage.spec.tsx`. (FR-007)
- [X] T015 (Medium 1) Nothing can be typed or chosen in the questions while they are saved, so no typing is lost. Tests:
  `AssignmentPage.spec.tsx`.
- [X] T016 (Medium 2) No other item is opened while one is saved. Tests: `AssignmentPage.spec.tsx`.
- [X] T017 (Medium 3) A check that takes no answer any more doesn't stop the item's other checks: it is neither asked for nor
  sent, and a comment not saved is shown. Tests: `AssignmentPage.spec.tsx`. (US2 AC5)
- [X] T018 (Medium 4) The item list is one tab stop with arrow keys, and scrolls to the item shown. Tests: `ItemList.spec.tsx`.
- [X] T019 (Medium 5) A keystroke renders only the row it changes. Tests: `ItemList.spec.tsx`.
- [X] T020 (Low 2) After a cancel or a new reviewer the answer not saved shows as well as its comment. Tests:
  `AssignmentPage.spec.tsx`. (US2 AC6)
- [X] T021 (Low 3) "Your comment is kept" only when there was one. Tests: `AssignmentPage.spec.tsx`.
- [X] T022 (Low 4) An item read again after a 409 is up to date in the list too. Tests: `AssignmentPage.spec.tsx`.
- [X] T023 (Low 5) A recording whose file is not on the API is said to be one that can't be played here, not a removed one.
  Tests: `http/reviewAssignments.spec.ts`, `AssignmentPage.spec.tsx`.
- [X] T024 (Low 6) Each radio group is named by its question. Tests: `AssignmentPage.spec.tsx`.
- [X] T025 (Low 7) The mock answers 400 to an empty change. A skip of an answered check without a comment stays a 409, as the API
  answers it: its service refuses that before it looks at the comment. Tests: `mock/reviewAssignments.spec.ts`.
- [X] T026 (Low 8) Tests for what had none: one submit at a time, only changed answers sent, a reviewer who can no longer
  review, the "left out" toast (US1 AC2), "Assign" waiting for the count, the limit of 500.
- [X] T027 `docs/specs/UISPEC.md` S42, S43, with `62-uispec.md`
- [X] T028 `docs/specs/DEVSPEC.md` section 13.3 and the shared parts, with `62-devspec.md`
- [X] T029 `docs/specs/TESTSPEC.md`: the new and changed spec files, with `62-testspec.md`
- [X] T030 `spec.md` "Choices made while building" and `test-plan.md`, with the "Previous"/"Next" follow-up
- [X] T031 The client and the mock follow the review of the API half: `answeredBy` on a check (none from an older API), a skip
  that names a recording, the same answer sent twice, who may filter by reviewer; the contract snapshot. Done before T027.
  Tests: `http/reviewAssignments.spec.ts`, `mock/reviewAssignments.spec.ts`, `contractFixtures.spec.ts`

## Phase 5: The second independent review

- [X] T032 (Low 1) The mock stores the same answer of the next reviewer as theirs, as the API does. Tests:
  `mock/reviewAssignments.spec.ts`.
- [X] T033 (Low 2) After an item changed, a check answered again is always sent, also with the answer it had. Tests:
  `AssignmentPage.spec.tsx`. (US2 AC4)
- [X] T034 (Low 3) What is not saved of a check that takes no answer any more can be discarded. Tests:
  `AssignmentPage.spec.tsx`; `docs/specs/UISPEC.md` S43. (US2 AC5)
- [ ] T035 What ran on the merged tree, and the TESTSPEC and DEVSPEC of T032 to T034
