# Feature Specification: The audit log's panel shows what a change to a person's access was

**Feature Branch**: `178-audit-access-panel` (from `origin/develop` at `a790d3a`)

**Created**: 2026-12-29

**Status**: Ready

**Input**: Git Issue #178 in curiouslearning/cl-cms-express-api, "Audit log: record role and language changes on a
user", its web part: the audit log's entry panel (screen S38) shows what a change to a person's access was.

**Issue**: #178 in curiouslearning/cl-cms-express-api; the folder number matches it. The API's part is on its `develop`
at `2c41ff5a`. It follows #61 (outside reviewers) and #171 (the Audit log page).

**Roadmap**: Stage 3, features F14 (audit log) and F18 (reviewer roles).

**Requirements touched**: R-54 (Audit log). Read and unchanged: R-03 (users), R-59 (outside reviewers).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what access a change gave or took (Priority: P1)

An admin doing an access review opens the entry of a change to a person and reads, in words, what kind of change it was
and the role and languages the person had before and has after.

**Why this priority**: it is the issue. Today the panel names the record and says that no values are kept.

**Independent Test**: open the entry of a reviewer who was given a language and read the panel.

**Acceptance Scenarios**:

1. **Given** an entry of a person added, or added back, **When** it is opened, **Then** the panel says so, that they had
   no access before, and the role and languages they were given.
2. **Given** an entry of a person removed, **When** it is opened, **Then** the panel says so, the role and languages they
   had, and that they have no access after.
3. **Given** an entry whose role, languages, or both differ, **When** it is opened, **Then** the panel says which
   changed, and shows both sides. The same languages in another order are not a change.
4. **Given** the entry holds languages, **When** it is opened, **Then** each shows by its name and code; one that is gone
   from the CMS, or whose name can't be loaded, shows by its code.
5. **Given** the entry holds access, **When** it is opened, **Then** the closing sentence says that the role and languages
   are kept and no other value is. **Given** it holds none, **Then** the sentence says that this change's values are not
   kept.

---

### User Story 2 - The page works with an older or a newer API (Priority: P2)

**Why this priority**: the two parts are released apart; a page of the log must not fail for a field.

**Independent Test**: read a page whose entries have no access field, and one with a role this version does not know.

**Acceptance Scenarios**:

1. **Given** an API that does not send the field, **When** the page loads, **Then** its entries show as they did.
2. **Given** a role this version does not know, **When** the entry is opened, **Then** the role shows by the API's name.

---

### User Story 3 - The sample data behaves like the API (Priority: P3)

A person trying the CMS on sample data changes someone on Users and finds the entry in the Audit log.

**Why this priority**: it is how the panel is tried and tested without a server.

**Independent Test**: on the sample data add, change and remove a person, then read the log.

**Acceptance Scenarios**:

1. **Given** the sample data, **When** a person is added, added back, changed or removed, **Then** the log has one new
   entry that names them by id, never by email, with the access before and after by the API's rules.
2. **Given** a change that alters neither role nor languages, **Then** its entry holds no access change.
3. **Given** a refused change, **Then** there is no entry.

### Edge Cases

- A reviewer with no language: "no languages", so an empty list is not read as missing data.
- Staff: the role alone; they have no review languages.
- A language's delete: its entry is about the language, holds no access and names the reviewers it was taken from among
  its records. It shows as every change does; its sentence stays true, as the reviewers' lists are not kept.
- An entry from before the API's part holds no access and shows as it did.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The panel MUST say in words what the change did to the person's access: added or added back, removed, role
  changed, languages changed, or both changed; and show the access before and after.
- **FR-002**: Role names MUST be the ones the Users page uses; an unknown role shows by the API's name.
- **FR-003**: Languages MUST show by name and code, or by code alone when the name is not known.
- **FR-004**: The closing sentence MUST be true of the entry shown.
- **FR-005**: An access field that is missing, or whose shape is wrong, MUST be read as no access change; the page still
  shows.
- **FR-006**: The sample data's changes of people MUST add the entries the API would.

### Key Entities

- **Access change**: on a change entry; the role and review languages before (none for a person who had no access) and
  after (none for a person removed).

## Success Criteria *(mandatory)*

- **SC-001**: From one opened entry an admin can say who changed a person's access, when, and what it was before and is
  after, without another page. (The person is named by their id, as the API records them.)
- **SC-002**: A page of the log from an API without the field shows the same facts as before; only the closing
  sentence now speaks of the entry's own change ("this change"), so that it stays true.

## Clarifications

### Session 2026-12-29 (answered by the agent)

- Q: Can the panel tell a person added from one added back? → A: no, both have nothing before. It says "Added, or added
  back".
- Q: One sentence for every entry, or one per case? → A: one per case. A single sentence with an exception would be false
  for a language's delete and for entries from before the API's part, which changed access and hold no values.
- Q: When the access is null on an entry about a user, does the panel say "no access changed"? → A: no. An entry from
  before the API's part has null too, so the panel can't know.
- Q: What shows while the languages load, or when they can't? → A: the codes, which are what the log holds. No error: the
  names are a help, not the entry.
- Q: Does the sample data's language delete add an entry too? → A: no. Only changes of people do; the sample's other
  writes add none, as before.
- Q: Does a history of one person, narrowed to Users, miss the language deletes that took a language from them? → A: no
  such history exists in the web app. The page's "Person" is who made a change (the API's `actor`), and the API's filter
  by record is not used (PRD, R-54: a record's history is not built). Nothing to fix; whoever builds it must ask by the
  record's id without a kind of record.

### Analysis 2026-12-29 (answered by the agent)

- Q: Is every requirement covered by a task? → A: yes: FR-005 by T001, FR-006 by T002, FR-001 to FR-004 by T003. FR-002's
  unknown role needs T001 to keep it as sent and T003 to show it.
- Q: Does the specification conflict with the living documents? → A: they say that the log keeps no values from before or
  after a change (UISPEC S38, PRD R-54) and that the sample's writes add no entry (DEVSPEC 23.1). T004 to T006 rewrite
  them.

## Assumptions

- The person changed stays named by their id under "Records". Showing their email is not asked for.
- The list's rows stay as they are: the operation says that a user was changed.
