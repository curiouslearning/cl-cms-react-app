# Feature Specification: Items still to be created on the worklist (web)

**Feature Branch**: `41-worklist-slice3` (from `origin/develop` at `d7675b7`)

**Created**: 2026-12-30

**Status**: Draft. The product owner chose option A (a computed line with "Add") on 30 Dec 2026. The clarify and analyze
answers are the agent's.

**Input**: the web half of slice 3 of Git Issue #41, "F5 · Recording and upload worklist" (roadmap Stage 1): "'To be created'
placeholder items for assets a new game needs".

**Issue**: curiouslearning/cl-cms-express-api#41. **API side**: `specs/191-worklist-placeholders` there, which holds what was
decided and why. Earlier slices: `specs/041-recording-worklist`, `specs/175-worklist-recording`.

**Requirements touched**: **R-63**. Read, not changed: **R-10** (creating items), **R-02** (roles).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what is still to be created (Priority: P1)

Staff see on the worklist, with the items to record, what the games ask for that the library does not have.

**Independent Test**: a game that asks for 10 words tagged "ftm" while the library has 3.

**Acceptance Scenarios**:

1. **Given** such a game, **When** the worklist opens, **Then** its first page starts with a line that says in words that it
   is to be created: how many at most, of what kind, with which tag, how long, and for which games.
2. **Given** a line, **Then** it has no link and no "Upload": it is not a library item.
3. **Given** a filter or a later page, **Then** the lines follow the filter, and only the first page shows them.
4. **Given** nothing to record but something to create, **Then** the page does not say that nothing is waiting.
5. **Given** a contributor, **Then** the line shows without "Add".

### User Story 2 - Add the item from the line (Priority: P1)

**Independent Test**: "Add" on that line, type a word, create it.

**Acceptance Scenarios**:

1. **Given** an editor, **When** "Add" is chosen, **Then** the library's own "Add a word" dialog opens on the worklist, with
   the line's tag filled in and what the game needs said in it.
2. **Given** the item is created, **Then** the person stays on the worklist, the line asks for one fewer, and the item is a
   normal line to record.
3. **Given** the API refuses (409, the word exists; 403, not allowed), **Then** the dialog stays open with the API's message
   and what was typed, as the upload dialog does.
4. **Given** a recording chosen in that dialog is not saved, **Then** the dialog says that the item exists and can be recorded
   from the list.

### Edge Cases

- The new item does not match the line (another tag, too long): it is listed as an item to record, and the line stays or the
  game stays short. The dialog names the tag and the length to avoid it.
- 375 px: the page does not scroll sideways; the table scrolls inside its own region, as before.

- **Known gap: a tag with a comma in it (review, L3).** A requirement rule may ask for the tag "a, b", but the word form reads its
  tags as a list separated by commas (`features/words/model/wordRules.ts`), so "Add" fills it in and saves two tags, "a" and "b".
  The word then does not count for the rule and the line stays. The form is not changed here; such a word can be tagged by an
  import or the API.

## Requirements *(mandatory)*

- **FR-001**: The page MUST show the API's `toCreate` lines first, on page 1, told apart by text, not by colour alone.
- **FR-002**: The announced count MUST say how many are to be created, apart from the items.
- **FR-003**: Editors MUST have "Add" on each line, named for its kind, tag and length; contributors MUST NOT.
- **FR-004**: "Add" MUST use the library's create dialog, its rules and its routes, unchanged for the library page.
- **FR-005**: After an item is created the list MUST be read again from its first page, and focus go to its heading.
- **FR-006**: Nothing MUST join the start-up bundle; the dialog's code loads when "Add" is first chosen.

## Success Criteria *(mandatory)*

- **SC-001**: From a line to its item created takes one dialog, without leaving the page.
- **SC-002**: No line can be mistaken for a library item by someone who cannot see colour, or who hears the page.

## Clarifications

### Session 2026-12-30 (the agent's answers)

- Q: In the table, or in a card of its own? → A: In the table, first: what a game needs comes first there, and the new item
  then appears in the same place.
- Q: On every page? → A: On page 1 only: the lines are not part of the pages.
- Q: Which words? → A: "To be created", the issue's own.
- Q: Fill in more than the tag? → A: No: a rule does not say which word (the API's spec).

### Choices made while building

- **Texts that are too long (review, M1).** The mock counts as the API does since its spec's T007: an item over a rule's blocking
  longest text does not count as in the library, as a new one can stand in for it, unless every matching item must pass.

- **Closing during a create (review, L1).** The library's forms wait for the dialog and tell it that they are busy, so it cannot
  be closed from the create to the end of the upload. "Cancel" is inert while a request runs in the edit dialogs too, as they share the forms.

### Analyze (2026-12-30, the agent's answers)

- FR-001 to FR-003 are T003; FR-004 T002 and T004; FR-005 and FR-006 T004. No critical finding.
