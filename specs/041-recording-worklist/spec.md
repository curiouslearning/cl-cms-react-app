# Feature Specification: Recording worklist page (web)

**Feature Branch**: `41-recording-worklist` (from `origin/develop` at `69bb57d`)

**Created**: 2026-12-29

**Status**: Draft. Written by the agent from the issue, the API's spec and the living documents. The product decisions
are the product owner's (29 Dec 2026); the clarify and analyze answers are the agent's.

**Input**: the web half of Git Issue #41, "F5 · Recording and upload worklist" (roadmap Stage 1).

**Issue**: curiouslearning/cl-cms-express-api#41. **API side**: `specs/173-recording-worklist` there (the read
`GET /api/languages/{code}/worklist`). The API is released first.

**Requirements touched**: new **R-63**. Read, not changed: **R-11** and **R-60** (uploads, notes, versions), **R-58** (a
token's draft), **R-02** (roles).

## Decisions (the product owner, 29 Dec 2026)

- **D1**: This slice is the list and the upload onto the item. "To be created" placeholders for the items a new game needs,
  and recording in the browser, are slice 2 and not built.
- **D2**: A new page, S40, reached from the language's library.
- **D3**: Admins, users and contributors read it; uploading follows the existing upload roles (admins and users).
  Reviewers see nothing of it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what a language still needs recorded (Priority: P1)

From the language's library a staff member opens "Recording worklist" and reads what still needs a recording: what a game
needs first, with the games' names.

**Why this priority**: the list is the goal of the issue.

**Independent Test**: open the page on the sample data for English and compare it with the library's items without audio.

**Acceptance Scenarios**:

1. **Given** the library, **When** "Recording worklist" is followed, **Then** the page opens for the same language, and a
   link leads back.
2. **Given** unrecorded items, **When** the page opens, **Then** each row names the item in its script, its kind, what is
   missing (a letter's sounds by name) and the games that need it, in the API's order.
3. **Given** an item with a draft waiting, **Then** the row says "Draft waiting" in words, with a way to the item in the
   library, where it is reviewed.
4. **Given** the filters, **When** a kind or a game is chosen, **Then** the list follows and the choice is in the address.
5. **Given** more than 50 items, **Then** they come a page at a time.
6. **Given** nothing left to record, **Then** the page says so; **given** filters that match nothing, **Then** it says that
   and offers to clear them.
7. **Given** a failed load, **Then** the page says why and offers "Try again".

---

### User Story 2 - Upload a recording onto the item (Priority: P1)

An editor uploads a file straight from a row, with an optional note, and the item leaves the list.

**Why this priority**: the other half of the slice.

**Independent Test**: upload a file for a word on the sample data; the word is gone from the list and has audio in the
library.

**Acceptance Scenarios**:

1. **Given** an editor and a listed word, **When** they choose "Upload", a file and a note, **Then** the recording is
   saved with the note, a message says so, the list is read again without the word, and focus is on the list's heading.
2. **Given** a letter with two unrecorded sounds, **Then** each sound has its own upload, named by the sound; after one
   upload the letter stays for the other.
3. **Given** a file of another type or over 5 MB, **Then** nothing is sent and the dialog says why.
4. **Given** a failed upload, **Then** the dialog stays open with the reason and the note.
5. **Given** a contributor, **Then** there is no upload control and the page says they have read-only access.

---

### User Story 3 - See what each game still needs (Priority: P2)

The page lists the games switched on in the language, with how many recordings each needs and how many items its
requirements ask for that the library does not have.

**Why this priority**: recording everything listed may still leave a game short.

**Independent Test**: a game whose requirements ask for more words than the library has shows the difference.

**Acceptance Scenarios**:

1. **Given** games switched on, **Then** each shows its recordings to make and its items not in the library.
2. **Given** a game whose check could not run, **Then** it says so with the reason.
3. **Given** no game switched on, **Then** the page says so.

### Edge Cases

- A letter with no sound yet: the row says so; there is no upload, and the item's link leads to the library to add one.
- Another language is picked while a game's filter is set: the filters are cleared, as a game belongs to one language.
- The address names a game that is not switched on any more: the API's message shows with "Clear filters".
- An upload on a later page: the list is read from its first page, as the rows move up.
- An upload fails because the item was deleted, or is saved without an answer: closing the dialog reads the list again.
- A game whose requirements are met: it needs no recording, whatever is unrecorded (the API review's M1).
- An item recorded by somebody else meanwhile: the upload becomes its next version (R-60); the list then no longer has it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The library page MUST link to the worklist for every staff role, and the worklist back to the library.
- **FR-002**: The page MUST show, for the current language, the API's worklist in its order: item, kind, what is missing,
  who needs it, recordings waiting for review (for a letter per sound), and always how many show, announced.
- **FR-003**: It MUST filter by kind and by game, and page by 50, with the view in the address.
- **FR-004**: Editors MUST be able to upload a file with an optional note for each missing recording; the list MUST be read
  again after it.
- **FR-005**: Contributors MUST see no upload control; reviewers MUST not reach the page.
- **FR-006**: It MUST list the games switched on in the language with what each still needs, how many more items included.
- **FR-007**: Loading, empty, no-match and failed states MUST each say what they are; the page MUST have no axe violation, in
  the light and dark themes, and be usable at phone width.

### Key Entities

- **Worklist item** and **worklist game**: as the API answers them; nothing is kept in the browser but the filters in the
  address.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From a listed item to its recording saved takes one dialog, without leaving the page.
- **SC-002**: What the page lists for a language equals the library's items without audio (phonemes left out).
- **SC-003**: The start-up code does not grow by the page's own code.

## Assumptions

- The current language of the CMS (S30) is the language of the worklist, as in the library.
- Reviewing a draft stays where it is, in the library's panel.

## Clarifications

### Session 2026-12-29 (the agent's answers)

- Q: Where does the page live, and is it a menu item? → A: At `/library/worklist`, reached by a link in the library's
  header, not in the menu: D2 says it is reached from the library. "Library" stays the current menu item and the last
  crumb.
- Q: Does an upload happen in the row or in a dialog? → A: In a dialog that names the item and takes the file and the
  note, so a row stays one line and a note belongs to one recording.
- Q: What does a contributor see where an editor uploads? → A: The same rows with what is missing, without the button,
  and the library's sentence about read-only access.
- Q: Is a draft reviewed here? → A: No. The row says "Draft waiting", and the item's name links to its panel in the
  library, where Accept and Discard are.
- Q: What happens to the filters when the language changes? → A: They are cleared: a game belongs to one language.
- **Folder number**: `041`, as the API's folder for the same issue; the web repository has no other `041`.

### Analyze (2026-12-29, the agent's answers)

- Seven requirements, ten tasks, every requirement covered: FR-001, FR-002, FR-003 and FR-007 by T002, FR-004 by T003,
  FR-005 by T002 and T003, FR-006 by T004. No critical finding.
- "A game that is not switched on any more" (edge case) had no named test: it is in T002's `WorklistPage.spec.tsx`.
- "Reviewers must not reach the page" (FR-005) had no named test: the shell already keeps the two reviewer roles to their
  own page (R-02), so the route needs no rule of its own; T002 relies on that shared rule and adds no second test.
