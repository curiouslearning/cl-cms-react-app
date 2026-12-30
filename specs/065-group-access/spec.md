# Feature Specification: Groups screen

**Feature Branch**: `65-group-access` (commits on `65-group-access-slice1`)

**Created**: 2026-12-29

**Status**: Ready for planning

**Input**: User description: "The Groups screen (S41) for F15 group access, slice 1b, over the API contract of the API repository's `specs/065-group-access`."

**Issue**: curiouslearning/cl-cms-express-api#65 (roadmap Stage 4, F15 · Group access and targeting)

**Requirements touched**: R-64 (new, written in the API repository's PRD), R-52 (deleting a manifest a group lists), R-54 (the audit log names group changes), R-02, R-05, R-46

The API repository's `specs/065-group-access/spec.md` is the source of the behaviour. This spec covers only what a person
sees and does.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Say which content a group gets (Priority: P1)

An editor makes a group for a pilot or a study, gives it the manifest prepared for it in a language, and sees in one place
what each group gets.

**Why this priority**: Without it groups can only be made by calling the API. It is all of the screen's value.

**Independent Test**: Sign in as an editor, make a group, give it a study manifest, load the page again: the group lists
the manifest with its state.

**Acceptance Scenarios**:

1. **Given** the menu, **When** anyone on the staff opens "Groups", **Then** they see every group with its name, code, how
   many languages have their own content, and whether it is closed.
2. **Given** any Groups page, **When** it is open, **Then** it says plainly that groups do not reach phones yet.
3. **Given** an editor, **When** they make a group with a name and a code, **Then** the new group opens with no manifests
   and says it gets the normal content in every language.
4. **Given** a code another group has, open or closed, **When** the editor saves, **Then** the dialog stays open and says
   the code is taken.
5. **Given** a group, **When** an editor gives it a manifest of a language it has none for, **Then** the language appears
   with the manifest's name and state.
6. **Given** a group with a manifest for a language, **When** the editor gives it another of the same language, **Then**
   the dialog says beforehand which one it takes the place of, and the group then lists the new one.
7. **Given** a group's manifest, **When** the editor takes it away and confirms, **Then** the language is gone from the
   group.
8. **Given** a contributor, **When** they open a group, **Then** they can read everything and copy the code, and no action
   that changes the group shows.
9. **Given** a group someone else changed since the page was opened, **When** the editor saves a change, **Then** nothing
   is overwritten: the page says the group has changed and shows it as it is now.

---

### User Story 2 - End a study (Priority: P2)

An editor closes a group when its study ends, keeps its record, and can reopen it.

**Why this priority**: A study must be able to end, but the first study must start first.

**Independent Test**: Close a group: it moves below the open ones, marked closed, with no actions but "Reopen".

**Acceptance Scenarios**:

1. **Given** an open group, **When** the editor closes it and confirms, **Then** it is marked closed and takes no other
   change until it is reopened.
2. **Given** a closed group, **When** the editor reopens it, **Then** its code and manifests are as they were.

---

### User Story 3 - Not lose what a group uses (Priority: P3)

An editor who tries to delete a manifest a group lists is told which groups, and can open them.

**Why this priority**: The API already refuses; this makes the refusal useful.

**Independent Test**: Delete a listed manifest on the Manifests page: it stays, and the dialog names the groups.

**Acceptance Scenarios**:

1. **Given** a manifest two groups list, **When** an editor deletes it, **Then** it stays and the message names both.
2. **Given** the audit log, **When** a group was changed, **Then** the entry names a group in plain words, and the log can
   be narrowed to groups.

### Edge Cases

- No groups yet: the list says so, and an editor is offered "New group".
- An address of a group that does not exist: the right panel says it was not found; the list stays.
- No manifest can be given (only language manifests exist): the dialog says to make a study, pilot or other manifest
  first, with a link to Manifests.
- The group's manifest was deleted, or given by someone else, between loading and saving: the message is the API's reason.
- The list fails to load: the usual message with "Try again".
- Long names and codes wrap or are cut inside their row at phone width; nothing scrolls sideways.
- A browser that refuses the clipboard: the code stays selectable text and the button says it could not copy.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The menu MUST have "Groups" next to "Manifests" for every staff role. An outside reviewer has only their own
  page.
- **FR-002**: Every state of the screen MUST show the notice "Groups don't reach phones yet." with what that means:
  nothing set here changes what any phone gets.
- **FR-003**: The list MUST show each group's name, code, number of languages with their own manifest, and "Closed" when
  closed, open ones first, and MUST be searchable by name or code.
- **FR-004**: A group MUST show its name, code with a copy button, description, status, who last changed it and when, and
  for each language it lists: the language, the manifest's name as a link to it, its purpose and its state. It MUST say
  that every other language gets the normal content.
- **FR-005**: Editors MUST be able to create a group (name, code, description), change its name and description, give and
  take away manifests, close and reopen. The code can be chosen only at creation, and the dialog MUST say it can never be
  changed or used again.
- **FR-006**: The code field MUST be checked before sending: 3 to 32 lower-case letters, digits and single hyphens between
  them.
- **FR-007**: The name and description fields MUST ask not to write names, phone numbers or device ids of the people in the
  group (R-43).
- **FR-008**: "Give a manifest" MUST offer the study, pilot and other manifests with their language and state, not language
  manifests nor those the group already lists, and MUST name the manifest it would replace.
- **FR-009**: Taking away and closing MUST ask for confirmation, saying what follows. Reopening does not.
- **FR-010**: Every change MUST send the version the page shows. On a refusal because the group changed, the page MUST load
  the group again and say so.
- **FR-011**: Contributors MUST see everything and no action that changes a group.
- **FR-012**: A refused manifest delete MUST name the groups that list it.
- **FR-013**: The audit log MUST name changes of groups in plain words and offer "Group" as a kind of record.
- **FR-014**: The screen MUST work in light and dark, with the keyboard, with a screen reader, and at phone width.

### Key Entities

- **Group**: name, permanent code, description, open or closed, version, and at most one manifest per language.
- **Group's manifest**: a language and a study, pilot or other manifest, shown with its present name, purpose and state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An editor makes a group and gives it a manifest in under a minute, without help.
- **SC-002**: Anyone can tell from the first screen, without opening anything, that groups do not change what phones get.
- **SC-003**: No accessibility violation on the list, a group and each dialog, in light and dark.
- **SC-004**: Nothing scrolls sideways at a width of 375 pixels.

## Clarifications

### Session 2026-12-30 (a person's decision: george)

- Q: Does a closed group keep blocking the delete of a manifest it lists? → A: Yes, confirmed. The refusal and S41 say
  what to do: reopen the group, take the manifest away and close it again.

### Session 2026-12-29 (a person's decision: george)

- Build slice 1 now on the recommended answers of the API repository's spec. The screen says plainly that groups do not
  reach phones yet. Stephanie and Creesen confirm before slice 2, which is not built.

### Session 2026-12-29 (the agent's answers)

- Q: Where does the page sit? → A: In the "Release" menu after "Manifests"; `/groups` and `/groups/:id`, two panels like
  Manifests.
- Q: Does the group page show what the manifest contains? → A: No. It links to the manifest.
- Q: Does closing remove the group from the list? → A: No. It stays below the open ones, marked "Closed".
- Q: Does a contributor see who changed a group? → A: Yes, as on a manifest.
- Q: Should the manifest's page show which groups list it? → A: Not in this slice; the refused delete names them.
- Analyze: 14 of 14 requirements have a task; no critical finding. Two points answered: the page's own message for a name
  or description that names a person cannot be automatic, so FR-007 is a hint beside the field; "copy" with no clipboard
  is a message, not an error (T003).

## Assumptions

- The API part of slice 1 is on `develop` before this is released; until then the page works on sample data.
- Groups are few (tens), so the list is read whole.

## Out of scope

- Links or QR codes for joining a group, the published files of a group, a lock on a study's manifest (slice 2), random
  splits (#66).
