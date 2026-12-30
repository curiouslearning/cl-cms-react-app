# Feature Specification: Review assignments and checklists (web)

**Feature Branch**: `62-review-assignments`

**Created**: 2026-12-30

**Status**: Ready for planning

**Input**: Screens S42 and S43 for F17, slice 1, over the API contract of the API repository's
`specs/062-review-assignments`.

**Issue**: curiouslearning/cl-cms-express-api#62 (roadmap F17 · Review assignments and checklists)

**Requirements touched**: R-65 (new, written in the API repository's PRD), R-61 (an answer sets a review status), R-54
(the audit log names assignments), R-02, R-05, R-46

The API repository's `specs/062-review-assignments/spec.md` is the source of the behaviour, george's decisions of
30 December 2026 included. This spec covers only what a person sees and does.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Assign a review (Priority: P1)

An editor asks a colleague who reads the language to check a range of its items by a date.

**Independent Test**: Sign in as an editor, assign letters 1 to 3 to another editor: the assignment opens with them.

**Acceptance Scenarios**:

1. **Given** an editor on Review assignments, **When** they choose "New assignment", **Then** they pick the language, the
   kind of item, a review status, the range (with how many items there are), what to check, the reviewer and the date.
2. **Given** a complete form, **When** they assign, **Then** the new assignment opens, and the page says how many items
   without a recording were left out.
3. **Given** something missing or refused, **When** they assign, **Then** it is said at the field it is about and
   everything typed stays.

### User Story 2 - Go through the checklist (Priority: P1)

The reviewer answers item by item.

**Independent Test**: Sign in as the reviewer, answer an item: its review status shows in the library.

**Acceptance Scenarios**:

1. **Given** an assignment of theirs, **When** they open it, **Then** the first item with work left shows with its text,
   meaning, picture and recordings, and a question for each check.
2. **Given** answers to every question, **When** they save, **Then** the next item with work left opens.
3. **Given** "Problem" or "I can't check this" without a comment, **When** they save, **Then** nothing is sent and the
   comment field says what is missing.
4. **Given** an item that changed while it was open, **When** they save, **Then** it is loaded again, the comment stays
   and the answer is asked again.
5. **Given** an item that was deleted, or a recording that was removed, **Then** it can only be skipped, with a comment.
6. **Given** an assignment cancelled or given to someone else meanwhile, **When** they save, **Then** the page says so,
   takes no more answers and shows what was not saved.

### User Story 3 - See who has what (Priority: P2)

**Independent Test**: Open the page as an editor with an overdue assignment: it is first, and marked in words.

**Acceptance Scenarios**:

1. **Given** an editor, **When** they open the page, **Then** their own assignments show, the overdue ones first, with
   the progress in words.
2. **Given** the filters, **When** they choose everyone, a state or a language, **Then** the list follows and the address
   can be shared.
3. **Given** a contributor, **Then** they see every assignment without anyone's name, and nothing that changes one.
4. **Given** anyone but the reviewer, **When** they open an assignment, **Then** they read the answers and can't answer.

### User Story 4 - Correct an assignment (Priority: P2)

**Independent Test**: Give an assignment to someone else: the answers so far stay.

**Acceptance Scenarios**:

1. **Given** an editor on an assignment, **When** they change its title, date or reviewer, **Then** the page shows it.
2. **Given** a refusal, **Then** the dialog keeps what was typed.
3. **Given** an editor, **When** they cancel it and confirm, **Then** it is marked cancelled and takes no more answers.

### Edge Cases

- Nothing assigned to the reader: the list says so and offers everyone's.
- An address of no assignment, or one that is no id: the page says it doesn't exist.
- The reviewer lost their role: the row and the page say they can no longer review.
- Leaving with answers not saved asks first.
- Long texts and titles wrap at phone width; nothing scrolls sideways but the table, inside its own region.

## Requirements *(mandatory)*

- **FR-001**: The menu has "Review assignments" in "Language library" for every staff role; an outside reviewer never
  sees it.
- **FR-002**: The list opens on the reader's own, keeps its filters in the address and says each state in words.
- **FR-003**: Assigning, changing and cancelling are offered to editors only.
- **FR-004**: Names show to editors only, as the API sends them.
- **FR-005**: Only the assigned person is offered answers, and not on a cancelled assignment.
- **FR-006**: Every answer sends the content marker and the recording version that were on screen.
- **FR-007**: A refusal never loses what was typed.
- **FR-008**: The audit log names the kind of record "Review assignments".
- **FR-009**: Both addresses pass the accessibility checks for each role, in light and dark, at 375 px too.

## Success Criteria *(mandatory)*

- **SC-001**: An editor who has not seen the page assigns 50 words in under a minute.
- **SC-002**: A reviewer answers an item with two clicks a question and "Save and next".

## Assumptions

- The API's part is released first.
- The CMS sends no message (Q3): the form says to tell the reviewer.

## Choices made while building

- The menu item sits in "Language library", as only library items can be assigned in slice 1.
- The list opens on "Assigned to me" for every admin and editor, also for one with nothing assigned: it then offers "Show
  everyone's".
- An item's questions are answered together: "Save and next" needs all of them, which is what makes an item done.
- What was written stays while the reader moves between items, and is lost only when they leave the page and say so. It
  lives in the open page only: nothing half answered is stored.
- After an item changed, its answers not sent are cleared and the comments stay: an answer was about the old content.
- "Your comment is kept" is said only when there was one, and no comment of a check that can't be answered any more counts.
- While answers are saved the item stays: no other one opens and the fields can't be changed.
- `answeredBy` is read from the API and no page shows it yet.
- The change dialog after a 409 keeps the typing and the page is read again when it closes.
