# Feature Specification: Four small fixes from the 29 Dec release review

**Feature Branch**: `181-release-review-fixes` (from `origin/develop` at `69bb57d`)

**Created**: 2026-12-29

**Status**: Ready

**Input**: Git Issue #181 in curiouslearning/cl-cms-express-api, "Web: four small fixes from the 29 Dec release
review": four low-severity faults found in the light final review of the 29 December web release.

**Issue**: #181 in curiouslearning/cl-cms-express-api; the folder number matches it. Web only: the API does not change.

**Requirements touched**: R-54 (Audit log), R-59 (outside reviewers' languages), R-09 (delete a language), R-04 (tokens,
sample data only). No new requirement.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An audit log entry that opens stays open (Priority: P1)

An admin pages through the audit log on a slow connection. While the next page loads, the old rows are still on screen.
Picking one opened its entry, which vanished when the new page arrived: "This entry is not on this page of the log".

**Why this priority**: it can happen today, to every admin.

**Independent Test**: hold back the answer for page 2, press "Next", then pick a row of page 1.

**Acceptance Scenarios**:

1. **Given** a page or a filter's result is loading, **When** an admin picks a row still on screen, by mouse or by
   keyboard, **Then** nothing opens and the address does not change.
2. **Given** the same, **When** the admin looks at the rows or reaches one with the keyboard or a screen reader, **Then**
   they look dimmed, with no hand pointer or hover colour, and are announced as unavailable, still focusable.
3. **Given** the new page has arrived, **When** a row is picked, **Then** its entry opens as before.

---

### User Story 2 - Changing a reviewer's languages goes on after a conflict (Priority: P2)

An admin has a reviewer's languages open while someone else changes that reviewer, or deletes one of the languages.
"Save languages" is refused, and refused again however often it is pressed, until the dialog is closed and opened again.

**Why this priority**: happens only where a reviewer exists; must be fixed before `REVIEWERS_ENABLED` is switched on.

**Independent Test**: open the dialog, change the stored languages, save twice.

**Acceptance Scenarios**:

1. **Given** the reviewer's languages changed since the dialog opened, **When** the admin saves, **Then** nothing is
   saved, the dialog stays open showing the languages the reviewer has now, and says why.
2. **Given** that, **When** the admin chooses again and saves, **Then** it is saved.
3. **Given** one of the reviewer's languages was deleted since the page loaded, **When** the admin saves, **Then**
   scenarios 1 and 2 hold and the deleted language is no longer offered.
4. **Given** the person is no longer an active reviewer, or the list cannot be loaded again, **When** the admin saves,
   **Then** the dialog closes and the reason shows as a message.

---

### User Story 3 - A cancelled save touches no other dialog (Priority: P2)

An admin saves reviewer A's languages, presses "Cancel" while it is saving and opens reviewer B's dialog. When A's save
finished, B's dialog closed and its ticks were lost. If A's save failed, nothing said so.

**Why this priority**: as User Story 2.

**Independent Test**: hold back A's save, cancel, open B's dialog, tick a language, let A's save finish or fail.

**Acceptance Scenarios**:

1. **Given** A's save was cancelled out of and B's dialog is open, **When** A's save succeeds, **Then** B's dialog stays
   open with its ticks, and "Languages updated" shows.
2. **Given** the same, **When** A's save fails, **Then** B's dialog stays as it is and a message names A and the reason.
3. **Given** the dialog is still A's, **When** the save succeeds or fails, **Then** it closes, or stays open with the
   reason, as before.

---

### User Story 4 - The delete question makes no false claim (Priority: P3)

The question before deleting a language says "It has no content" even for one with letters, words or kept recordings,
which the API then refuses to delete.

**Why this priority**: wording; the API already refuses.

**Independent Test**: press "Delete" on a language with kept recordings and read the question.

**Acceptance Scenarios**:

1. **Given** any language that can be asked about, **When** an editor presses "Delete", **Then** neither the question
   nor the button's tooltip says the language has no content.

### Edge Cases

- A filter changed while a page loads: its rows are inert too, until the filter's own answer arrives.
- A page that fails to load: the error replaces the rows, as before.
- A's save cancelled, then A's own dialog opened again: the earlier save does not close it or change its ticks. Once the
  earlier save is stored, the next "Save languages" sends nothing: it shows what A has now and says to choose again,
  dropping the ticks made since the dialog opened.
- A cancelled save that is refused as out of date: the list still shows the real languages, and the message says so.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: While entries of another page or filter are loading, the audit log's rows MUST NOT open an entry, and MUST
  show and announce that they are unavailable without leaving the tab order.
- **FR-002**: When a save of languages is refused because the user changed (409) or is gone (404), the page MUST load the
  users again and the dialog MUST go on from the reviewer as they are now, or close with the reason when there is no
  reviewer to go on with.
- **FR-003**: A save MUST only close, or write a message into, the dialog it was started from; when that dialog is no
  longer open, its failure MUST show as a message that names the person.
- **FR-004**: The delete question and the "Delete" button's tooltip MUST NOT say that the language has no content.
- **FR-005**: The sample data MUST behave as the API for a language deleted from a reviewer's list, and the tests MUST
  use a language that was really deleted.
- **FR-006**: A sample token's expiry MUST be exactly 90 days after its creation time.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No pick on the audit log ends in "This entry is not on this page of the log" because a page was loading.
- **SC-002**: After a conflict, one more save is enough; the dialog never has to be closed and opened again.
- **SC-003**: No save changes a dialog other than its own, and no failed save goes unsaid.
- **SC-004**: Each of the four faults has a test that fails before its fix and passes after.

## Clarifications

### Session 2026-12-29

Answered by the agent, from the issue and the living documents.

- Q: Audit log: make rows inert, or put the row's page in the address? → A: inert. The rows on screen can also belong to
  other filters than the address's, where a page number would not bring the entry back; and picking would silently undo
  "Next".
- Q: "Previous" and "Next" while loading? → A: unchanged: pressing "Next" twice quickly is useful and loses nothing.
- Q: After a 409, reopen or close? → A: the same dialog goes on, with the ticks set to what the reviewer has now; the
  unsaved ticks are dropped, as they were chosen from a list that was wrong, and the message says to choose again.
- Q: What does the message say? → A: "This reviewer was changed meanwhile. The languages shown are the ones they
  have now; choose again and save." The API's own words ("reload and try again") ask for something no longer needed;
  they are kept where the dialog closes or was cancelled out of. It does not say who, as the change can be the admin's
  own earlier save (review M2).
- Q: The button's tooltip says "it has no content" too? → A: same false claim about the same action; fixed with it.

### Analyze, 2026-12-29

No critical finding: FR-001 to FR-006 have a task each (T001, T002, T003, T004, T002, T005), and no task is without a
requirement.

- Q: Is a row chosen by a filter's change covered as well as by "Next"? → A: yes, one rule (FR-001) and a case of its own.
- Q: Does a cancelled save's conflict also load the users again? → A: yes; the list is then right, and only the open
  dialog is left alone.

## Assumptions

- The issue says the sample data keeps a deleted language in a reviewer's stored list. On `develop` at `69bb57d` it
  does not (`mock/catalog.ts`, since #61's T016, with a test in `curation.spec.ts`). What is wrong is the page's test,
  which plants a language that never existed in the stored list, a state the API cannot have. Only that test changes.
- "Languages updated" keeps its wording when its dialog was cancelled out of.
- The Add user form is out of scope: it has no dialog and no conflict check.
