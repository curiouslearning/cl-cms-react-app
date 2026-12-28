# Feature Specification: Audit log screen for admins (web)

**Feature Branch**: `171-audit-log-screen-web`

**Created**: 2026-12-28

**Status**: Implemented

**Issue**: curiouslearning/cl-cms-express-api#171 (follows #63 and #118; roadmap Stage 3, F14)

**Requirements**: R-54 (extended: it had no web part); no new requirement id

**API side**: `specs/171-audit-log-screen` in cl-cms-express-api (the `actor` and `recordType` filters and the
`recordType` of each entry). The API is released first.

## User Scenarios & Testing

### User Story 1 - Read the log (Priority: P1)

An admin opens "Audit log" under Advanced and reads what was changed, by whom and when, newest first, a page at a time.

**Why this priority**: the log exists since #63 and nobody can read it without calling the API.

**Independent Test**: sign in as an admin on the sample data and open `/audit-log`.

**Acceptance Scenarios**:

1. **Given** an admin, **When** they open the page, **Then** a table lists the entries newest first: what was done, the
   kind of record, who, when (local time) and the outcome in words.
2. **Given** more entries than one page, **When** they press Next, **Then** the older ones show, and the page is in the
   address.
3. **Given** a user or a contributor, **When** they open the menu or the address, **Then** there is no link and the
   address says they are not authorized.
4. **Given** the log can't load, **Then** the page says why and offers "Try again".

### User Story 2 - Narrow it (Priority: P1)

The admin narrows the log by person, by kind of record and by first and last day, together or alone.

**Independent Test**: choose each filter on the sample data and read which entries stay.

**Acceptance Scenarios**:

1. **Given** the list of people, deactivated ones included, **When** one is chosen, **Then** only what they did shows.
2. **Given** a kind of record, **When** it is chosen, **Then** only entries about it show.
3. **Given** a first and a last day, **Then** the entries of both days, in the admin's own time zone, are included.
4. **Given** a first day after the last, **Then** the page says so and asks the API nothing.
5. **Given** nothing matches, **Then** the page says so and "Clear filters" shows everything again.
6. **Given** a filtered address is shared, **When** another admin opens it, **Then** they see the same view.

### User Story 3 - Open an entry (Priority: P1)

The admin opens an entry to see what changed.

**Independent Test**: select a change, a publish and a failed publish on the sample data.

**Acceptance Scenarios**:

1. **Given** a change, **When** it is selected, **Then** the panel shows who, when, how (signed in, or with which token),
   the operation, the address, the ids of the records and the status.
2. **Given** a Publish, rollback, promote or move back, **Then** the panel shows the revision, the revision put back, and
   the languages and every manifest with its version.
3. **Given** an entry that did not succeed, **Then** the panel shows the reason.
4. **Given** the keyboard, **When** an entry is opened with Enter, **Then** focus moves to the panel's heading.
5. **Given** a narrow screen, where the panel is under the list, **When** an entry is opened by any means, **Then** it is
   scrolled into view; not when the address opened it.
6. **Given** an open entry, **When** "Close" or Escape is pressed, **Then** it closes and focus is back on its row.

### Edge Cases

- A kind of entry or record this version of the web app does not know shows by the name the API sends.
- An address whose page is past the last, or whose entry is not on the page, says so and offers a way back.
- A filter in the address that the API would refuse (an unknown kind of record, a person's id over 200 characters, a day
  outside 2000 to 2100) is read as no filter; a filtered log that can't load offers "Clear filters" too.
- A link to an entry finds it only while it is on that page of the log: newer entries move it to a later one.
- A button that goes away once pressed leaves focus on the filters, never on the page's body.
- A person who is not in the list of people any more still filters by their id.

## Requirements

- **FR-001**: The page is at `/audit-log`, labelled "Audit log", for admins only, and is read only: no action in it.
- **FR-002**: The list shows 50 entries a page, newest first, with the total.
- **FR-003**: Filters: person, kind of record, first day, last day; each keeps the others and returns to page 1.
- **FR-004**: Filters, page and the open entry live in the address.
- **FR-005**: An entry shows everything the API sends about it.
- **FR-006**: Outcome and selection are never told by colour alone; the page passes the axe checks and works in both themes
  through the theme's tokens.

## Success Criteria

- **SC-001**: An admin finds who changed a kind of record on a given day without leaving the page.

## Assumptions

- Entries hold no values (#118): the panel says which records changed, not what the values were before and after.
- Retention and export are out of scope, and the page offers no delete.

## Clarifications

### Session 2026-12-28 (answered by the implementer)

- Q: Does an entry have its own address in the API? → No route reads one entry, and none is added: the list sends whole
  entries, so the panel shows the one on the page. An address whose entry is not on its page says so.
- Q: Which names for the kinds of record? → The menu's names where there is one.
- Q: Does the mock record what is done in it? → No. It serves sample entries; recording is the API's behaviour and is
  tested there.
- Q (review): Close and Escape or a toggle on the row? → "Close" in the panel, and Escape from the list or the panel.
- Q (review): Which years does a day take? → 2000 to 2100: the start of the day after 9999-12-31 is no time the API takes.
- Q: Which icon? → `HistoryOutlined`, unused so far.
