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
- [ ] T010 `CHANGELOG.md` and `specs/062-review-assignments/test-plan.md`, with what the browser check showed (FR-009)
- [ ] T011 The full gates' results: `docs/specs/changes/62-testspec-7.md` and `test-plan.md` section 6
