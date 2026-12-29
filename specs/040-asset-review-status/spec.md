# Feature Specification: Review status of library items and recordings, web part (Git Issue #40)

**Feature Branch**: `40-asset-review-status` (from `origin/develop`)

**Created**: 2026-12-29

**Status**: Ready (clarified)

**Input**: Git Issue #40 in curiouslearning/cl-cms-express-api, "F20 · Asset-level review status": the library shows
whether each item and each recording was reviewed, by whom and when, and lets editors set it. The API part is the API
repository's `specs/174-asset-review-status` (040 is taken there).

**Issue**: #40 in curiouslearning/cl-cms-express-api; the folder number matches it. Roadmap Stage 1, F20. The API part is
released first.

**Requirements touched**: R-61 (new, in the API's PRD), R-13 (the list's filters), R-60 (an item's recordings).

## Decisions of the product owner's stand-in (george, 29 December 2026)

- Four states: Not reviewed, AI checked, Native reviewed, Problem found.
- An item has a state, and so does each version of its recordings; a new version starts at Not reviewed.
- Editors set states; who and when are kept as history; Problem found needs a comment.
- The library list gets a filter by review state.
- Information only: nothing here changes what the requirements ask for or what Publish ships.
- No new screen: the library screens are extended. Outside reviewers get nothing new.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See and find items by review state (Priority: P1)

A content editor wants to know which words still need a native speaker's check.

**Independent Test**: open the library, pick "Not reviewed" in the Review filter; only such items stay, each row says so.

**Acceptance Scenarios**:

1. **Given** items in different states, **When** staff open the list, **Then** each row says its state in words.
2. **Given** the list, **When** a state is picked in "Review", **Then** only the items in it are listed, page 1 is shown,
   and the address holds the filter so that a link opens the same view.
3. **Given** a filter that matches nothing, **When** the list loads, **Then** "No items match these filters" offers
   "Clear filters", which clears this filter too.

### User Story 2 - Set an item's state and see its history (Priority: P1)

An editor checked a word with a native speaker and records it; a colleague later reads who said what.

**Independent Test**: select a word, open "Review status", set "Native reviewed" with a comment; the panel, the row and
the history show it.

**Acceptance Scenarios**:

1. **Given** a selected item, **When** the panel loads, **Then** "Review status" gives the state in words and when it was set.
2. **Given** an editor, **When** they pick a state, may add a comment and save, **Then** the panel and the list show the
   state and the history starts with the new entry.
3. **Given** "Problem found" without a comment, or neither a state nor a comment, **When** they save, **Then** nothing is
   sent, and the form says what is missing at the field concerned.
4. **Given** an item changed after its review, **When** it is shown, **Then** the panel says so beside the state. "Changed"
   is content only (george, 29 December 2026; D8 of the API's spec): what a learner sees or hears described, a phoneme's IPA
   in the letters and words that show it included; not tags, internal notes or recordings.
5. **Given** a contributor, **When** they open the item, **Then** they read the state and the history without names, and
   cannot add to it.
6. **Given** an entry a token made, **When** the history is read, **Then** the entry says it was made with a token.

### User Story 3 - The same for one recording (Priority: P2)

**Independent Test**: open "Recordings" of a word with two versions and mark version 1 "Problem found: echo"; version 2
stays "Not reviewed".

**Acceptance Scenarios**:

1. **Given** an item's recordings, **When** the list is open, **Then** each says its own state.
2. **Given** an editor, **When** they review one recording, **Then** only that recording's state and history change.

### Edge Cases

- The save fails: the message is shown, what was typed stays.
- The history cannot load: a message with "Try again"; the rest of the panel works.
- The item was deleted meanwhile: the save says that the item (or the recording or its item) no longer exists and offers
  "Reload"; what was typed stays until then.
- An API from before this change: items and recordings read as Not reviewed.
- A malformed `review` in the address: ignored, as the other filters are.

## Requirements *(mandatory)*

- **FR-001**: The list MUST show each item's state in words, not by colour alone.
- **FR-002**: The filter bar MUST offer "Any review", the four states and "Changed since its review"; the choice MUST live in the address as `review`.
- **FR-003**: The panel MUST have a "Review status" section: the state, when it was set, "Changed since" when it applies,
  and a button that opens the history and, for editors, the form.
- **FR-004**: The form MUST hold a state (or "Comment only") and a comment of at most 500 characters, and refuse in the page
  what the API would: neither, or Problem found without a comment.
- **FR-005**: Each recording MUST show its state and have the same button, named after that recording.
- **FR-006**: The history MUST be read only when opened, newest first: the state or "Comment", the comment, who (editors
  only) and when, and whether a token made it.
- **FR-008** (review of the branch): a review MUST be sent with the marker of the content on the panel. When the API answers that
  the content changed since (409), or that the item or recording is gone (404), the form MUST say so in a sentence, keep what was
  typed and offer Reload.
- **FR-007**: The page MUST have zero automated accessibility violations, and focus MUST NOT be lost on a save.

### Key Entities

- **Review entry**: an item or one recording, a state or none, a comment or none, who, when, by a person or a token.
- **State**: the newest entry's that set one.

## Success Criteria *(mandatory)*

- **SC-001**: An editor sets a state in at most four actions from the selected item.
- **SC-002**: Staff list the items in a given state with one choice.
- **SC-003**: No screen names a state by colour alone.

## Assumptions

- Phonemes have a state (the API gives one); they have no recordings of their own.
- UI text keeps its own page and approval; nothing changes there.

## Clarifications

### Session 2026-12-29 (clarify, answered by the agent)

- Q: Where does the list show the state? → A: In a "Review" column, so that Not reviewed is said too, rather than a mark
  only on reviewed rows, whose absence would be ambiguous.
- Q: Where is a recording's history? → A: Under that recording; the item's section shows only the item's own entries.
- Q: What does the form start on? → A: "Comment only", so that a comment never sets a state by accident.
- Q: Is a state change confirmed? → A: No: it is information only, nothing is lost, and setting another state undoes it.
- Q: What does the panel call the section, next to "Waiting for review" (an AI client's drafts)? → A: "Review status".

### Session 2026-12-29 (analyze, answered by the agent)

- Q: Does every requirement have a task? → A: FR-001 and FR-002 in T002; FR-003, FR-004 and FR-006 in T003; FR-005 in T004;
  FR-007 in T003 and T004 (axe with the form open) and the accessibility suite. No CRITICAL finding.
- Q: "Changed since" is on the item only: is a recording's missing? → A: No: a recording's file never changes; a new file is
  a new version.
