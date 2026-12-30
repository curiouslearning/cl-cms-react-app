# Feature Specification: Review assignments, slice 2: finished, changed and half-answered (web)

**Feature Branch**: `62-review-assignments-slice2` (from `origin/develop` at `235cf1ec`)

**Created**: 2026-12-30

**Status**: Clarified and analysed by the agent; building.

**Input**: what the product owner decided on 30 Dec 2026 about S42 and S43, over the API contract of the API repository's
`specs/197-review-assignments-slice2`, which is the source of the behaviour.

**Issue**: curiouslearning/cl-cms-express-api#62 (roadmap F17 · Review assignments and checklists)

**Requirements touched**: R-65. Read, not changed: R-61, R-46.

**Not this slice**: games, problems on the recording worklist and outside reviewers, which `specs/062-review-assignments`
called slices 2 to 4.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A finished assignment is not cancelled (Priority: P1)

**Independent Test**: open a Done assignment as an editor: "Change" is there, "Cancel assignment" is not.

1. **Given** a Done assignment, **When** an editor opens it, **Then** it can be changed and not cancelled.
2. **Given** one that became Done while it was open on the page, **When** they cancel it, **Then** the API's refusal shows,
   the page shows it as Done, and the focus is on its title, as the button is gone.
3. **Given** an open or overdue one, **Then** cancelling is as before.

### User Story 2 - What changed since its review is assigned and marked (Priority: P1)

**Independent Test**: choose "Changed since its review" in "New assignment": the count is that of the library's filter.

1. **Given** the form, **When** the editor chooses "Changed since its review", **Then** the items are counted and assigned
   from those only.
2. **Given** an item whose content changed since its review, or since the review of a recording it serves, **When** it is
   opened, **Then** the panel says so above the questions.
3. **Given** that item, **When** what changed is answered Yes or Problem, **Then** the page no longer says it.

### User Story 3 - Save what is answered, finish later (Priority: P1)

**Independent Test**: answer one of two questions and save: the answer is stored, the item says "Part done".

1. **Given** an item with two questions, **When** one is answered and saved, **Then** it is stored, the item shows "Part
   done", the progress does not count it, and the next item with work left opens.
2. **Given** it is the only item with work left, **When** part of it is saved, **Then** it stays open and the page says that
   it still has a question to answer.
3. **Given** nothing answered and nothing written, **When** they save, **Then** nothing is sent and the open questions say
   "Choose an answer".
4. **Given** a comment written without an answer, or a Problem without a comment, **When** they save, **Then** nothing is
   sent and that question says what is missing, whatever the others hold.
5. **Given** the page is opened again another day, **Then** the stored answers show, and the first item with work left,
   half answered or not, is the one that opens.

### Edge Cases

- The item changed since it was opened, with some questions open: as in slice 1; those not written on stay open.
- A deleted item with one question answered: the other can be skipped, or left.
- An API from before this slice sends no marks: none shows.

## Requirements *(mandatory)*

- **FR-001**: "Cancel assignment" MUST NOT be offered on a Done assignment.
- **FR-002**: "Review status" in "New assignment" MUST offer the library filter's "Changed since its review".
- **FR-003**: The item MUST say in words that it changed since its last review, until what changed is answered.
- **FR-004**: "Save and next" MUST send every question that has a new answer and leave the untouched ones open.
- **FR-005**: The list of items MUST tell an item answered in part from one not started, in words.
- **FR-006**: "Previous" and "Next" MUST be one component in `src/shared/ui`, for the five lists that have them.

## Success Criteria *(mandatory)*

- **SC-001**: A reviewer who can check only the text of a word saves it without skipping the recording.

## Clarifications

### Session 2026-12-30 (the agent's answers)

- Q: Does "Save and next" keep its name when part of an item is saved? → A: Yes: it saves, and goes on to the next item with
  work left; the item comes round again.
- Q: Which comes first when an item is half answered? → A: The order of the items stays; "work left" includes them.
- Q: Does a changed item answered by "I can't check this" stop saying it? → A: No: a skip sets no review.

### Analyze 2026-12-30 (the agent's answers)

- FR-001 (T001), FR-002 and FR-003 (T002), FR-004 and FR-005 (T003), FR-006 (T004).

## Choices made while building

- **A line for the whole item**, not one per question: "This item changed since its last review. Check it as it is now."
- **The dimmed "Previous" and "Next"** of the library and the audit log take the shared button's look (70% instead of 50%),
  which keeps their words readable.
- **What a checklist cannot clear** (after the independent review): the item's mark stays and the line says so. "New
  assignment" looks at the range for "Audio only" alone: the library's list has the item's own mark, not its recordings'.
- **An answer not saved whose item changed** while another one was open is cleared, a chosen "I can't check this" too.
- **The last toast** counts the items the library marks as changed. A mark on a recording alone is not in that list, so it is
  not counted; the item itself says it.
