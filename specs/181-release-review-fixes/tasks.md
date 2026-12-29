---
description: "Tasks for Git Issue 181 (web): four small fixes from the 29 Dec release review"
---

# Tasks: Four small fixes from the 29 Dec release review (Git Issue #181)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY. Each task's `it(...)` cases are written first and seen failing before the task's code.

One task = one commit with its code, its tests and its `[X]`; fast mode before each. No set-up or foundational phase:
nothing is shared between the stories. T002 and T003 touch the same files, so they go in order; the others are
independent. T001 alone is a releasable first step.

## Phase 1: User Story 1 - An audit log entry that opens stays open (P1)

**Independent test**: hold back page 2, press "Next", pick a row of page 1: nothing opens.

- [X] T001 [US1] Rows are inert while a page or filter loads (FR-001) in `src/features/audit-log/components/AuditTable.tsx`
  and `AuditLogPage.tsx`. Tests in `AuditLogPage.spec.tsx`: picks by row, button and keyboard while loading open nothing
  and leave the address; the button is `aria-disabled` and focusable; no axe violation; a pick works once loaded; the
  same after a filter change.

## Phase 2: User Story 2 - Changing a reviewer's languages goes on after a conflict (P2)

**Independent test**: open the dialog, change the stored languages, save twice.

- [X] T002 [US2] After a 404 or 409 the dialog goes on from the reviewer as they are now, or closes with the reason
  (FR-002, FR-005) in `src/features/users/components/UsersPage.tsx` and `ReviewLanguagesDialog.tsx`. Tests in
  `UsersPage.reviewers.spec.tsx`: the conflict case ends in a second save that works; a language really deleted while
  the page is open (replaces the case that planted a code that never existed); staff by now, and a list that cannot be
  read again, close the dialog with the reason.

## Phase 3: User Story 3 - A cancelled save touches no other dialog (P2)

**Independent test**: hold back A's save, cancel, open B's dialog, let A's save finish, then fail.

- [X] T003 [US3] A save closes or writes into only the dialog it was started from; its failure otherwise shows as a toast
  naming the person (FR-003) in `ReviewLanguagesDialog.tsx` and `UsersPage.tsx`. Tests in `UsersPage.reviewers.spec.tsx`:
  success, failure and conflict after Cancel with B's dialog open; the same reviewer's dialog opened again.

## Phase 4: User Story 4 - The delete question makes no false claim (P3)

**Independent test**: press "Delete" on a language with kept recordings and read the question.

- [X] T004 [US4] The question and the tooltip no longer say the language has no content (FR-004) in
  `src/features/languages/components/LanguagesPage.tsx` and `LanguageRowActions.tsx`. Tests in `LanguagesPage.spec.tsx`.

## Phase 5: Sample data

- [X] T005 A sample token's two times come from one reading of the clock (FR-006) in `src/shared/api/mock/curation.ts`.
  Test in `curation.spec.ts`, with a clock that moves at every reading.

## Phase 6: Living documents and delivery

- [X] T006 `docs/specs/UISPEC.md` (S7, S29, S38) and its fragment `docs/specs/changes/181-uispec.md`
- [X] T007 `docs/specs/DEVSPEC.md` (23, 23.1) and its fragment `docs/specs/changes/181-devspec.md`
- [X] T008 `docs/specs/TESTSPEC.md` (14, 18, 29, 31.3: counts and what the cases check) and its fragment
  `docs/specs/changes/181-testspec.md`
- [X] T009 `CHANGELOG.md` under Unreleased
- [X] T010 `specs/181-release-review-fixes/test-plan.md` with the full run's results, and the TESTSPEC section 7 fragment
  `docs/specs/changes/181-testspec-7.md`

## Phase 7: Review findings

Each finding of the independent review is a task and a commit of its own.

- [X] T011 Fix T003 (review M1): a cancelled save refused as out of date gives the API's reason, not "choose again and
  save", which pointed at whatever dialog is open. `UsersPage.tsx`, `ReviewLanguagesDialog.tsx`; the whole message
  asserted in `UsersPage.reviewers.spec.tsx`.
- [X] T012 Fix T002 and T003 (review M2): neutral words ("This reviewer was changed meanwhile."), as the change can be
  the admin's own earlier save; a dialog whose row has changed since it opened sends no stale save. `UsersPage.tsx`; the
  same reviewer's dialog opened again presses "Save languages" in `UsersPage.reviewers.spec.tsx`; `spec.md`, UISPEC S29,
  TESTSPEC 29.
- [X] T013 Fix T002 (review L1): when the dialog closes itself, focus goes to the row's action button. `UsersPage.tsx`,
  `UsersPage.reviewers.spec.tsx`, UISPEC S29.
- [X] T014 Fix T001 (review L5): the whole row is dimmed while entries load, with no hover colour. `AuditTable.tsx`,
  `AuditLogPage.spec.tsx`, UISPEC S38.
- [X] T015 Fix T007 (review L4): DEVSPEC 23 says when the dialog asks for the languages again (only when the reviewer's
  differ), and what T011 to T013 changed.
- [X] T016 Fix T006 (review L2, L3): the two known limits in UISPEC S29; T013's other case, focus left on "Change languages" when the
  row still has it, asserted in `UsersPage.reviewers.spec.tsx`.
- [X] T017 The full run after the review in `test-plan.md` and `docs/specs/changes/181-testspec-7.md`.

## Phase 8: Second review

- [X] T018 Fix T012 (second review 1): UISPEC S29's "not even sent" after the deleted-language sentence, whose "That" it
  had changed the meaning of.
- [ ] T019 Fix T015 (second review 2): DEVSPEC 23, a row out of date sends no update, but the lists are still read.
- [ ] T020 Fix T011 (second review 3): focus lost with "Change languages" when a cancelled save finds no active reviewer any
  more goes to the row's action. `UsersPage.tsx`, `UsersPage.reviewers.spec.tsx`, UISPEC S29, DEVSPEC 23, TESTSPEC 29.
- [ ] T021 Fix T013 and T015 (second review 4): the missing case of a deactivated reviewer, focus on "Reactivate", in
  `UsersPage.reviewers.spec.tsx`; DEVSPEC 23 on "Cancel" pressed while the languages are read for a row out of date.
- [ ] T022 The full run after the second review in `test-plan.md` and `docs/specs/changes/181-testspec-7.md`.
