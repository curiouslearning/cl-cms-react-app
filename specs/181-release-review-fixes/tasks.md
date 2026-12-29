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
- [ ] T007 `docs/specs/DEVSPEC.md` (23, 23.1) and its fragment `docs/specs/changes/181-devspec.md`
- [ ] T008 `docs/specs/TESTSPEC.md` (14, 18, 29, 31.3: counts and what the cases check) and its fragment
  `docs/specs/changes/181-testspec.md`
- [ ] T009 `CHANGELOG.md` under Unreleased
- [ ] T010 `specs/181-release-review-fixes/test-plan.md` with the full run's results, and the TESTSPEC section 7 fragment
  `docs/specs/changes/181-testspec-7.md`
