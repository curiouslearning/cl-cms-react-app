# Tasks: Review assignments, slice 2 (web)

**Input**: [spec.md](spec.md), [plan.md](plan.md). Tests first, seen failing. One commit per task, light mode, in order.

- [X] T001 [US1] No "Cancel assignment" on a done one (FR-001): `AssignmentPage.tsx`, `AssignmentActions.tsx`, the mock.
- [X] T002 [US2] Assign what changed, and say it on the item (FR-002, FR-003): the contract snapshot and fixture, `types.ts`,
  `http/reviewAssignments.ts`, the mock, `NewAssignmentDialog.tsx`, `ItemPanel.tsx`.
- [X] T003 [US3] Save part of an item (FR-004, FR-005): `ItemPanel.tsx`, `AssignmentPage.tsx`, `assignmentWords.ts`.
- [X] T004 `PagerButton` in `src/shared/ui` for the library, the audit log, the worklist, the outside reviewer's page and
  S42 (FR-006).

## Living documents (fragments in `docs/specs/changes/`)

- [X] T005 PRD R-65; fragment `62-prd.md`.
- [X] T006 DEVSPEC sections 8.1 and 13.3; fragment `62-devspec.md`; `CHANGELOG.md`.
- [X] T007 UISPEC S42 and S43; fragment `62-uispec.md`.
- [X] T008 TESTSPEC; fragment `62-testspec.md`.

## Delivery

- [X] T009 `test-plan.md`.

## After the independent review

- [X] T010 Fix T002: an answered item that changed asks for an answer when nothing is chosen, and is not called finished with
  a part of it: `ItemPanel.tsx`.
- [X] T011 Fix T002: the item says when the checklist does not ask about what changed, and "New assignment" says it of
  "Audio only": `ItemPanel.tsx`, `NewAssignmentDialog.tsx`.
- [X] T012 Fix T002: a comment typed and taken out again leaves nothing to save: `ItemPanel.tsx`.
- [X] T013 An answer not saved is cleared, and the item says so, when what it was about changed while another item was open
  (older than this slice): `ItemPanel.tsx`, `answers.ts`.
- [X] T014 The contract snapshot and the living documents after T010 to T013; `CHANGELOG.md` unchanged.

## After the second review

- [X] T015 Fix T013: a cleared answer on a check that is asked again leaves nothing to save when its comment is the stored one,
  so the item's other answers can be saved: `ItemPanel.tsx`.
- [ ] T016 Fix T003: the last toast says how many items are still marked changed: `AssignmentPage.tsx`, `assignmentWords.ts`;
  UISPEC S43, DEVSPEC 13.3 and TESTSPEC 31.7.
