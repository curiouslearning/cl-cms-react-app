# Feature Specification: UI text page

**Feature Branch**: `issue-43` (from `origin/main` at `2f6bcd6`)

**Created**: 2026-12-10

**Status**: Ready (clarified; written after the code, from it; see [plan.md](plan.md#complexity-tracking))

**Input**: Git Issue #43 "F4 · UI text in the language library", the work brief written from it on 2026-12-09, and
the API's `specs/043-ui-text/` (its contract: `contracts/ui-text-api.md` there, `docs/openapi.yaml`).

**Issue**: #43 in curiouslearning/cl-cms-express-api; the folder number matches it

**Requirements touched**: new R-47, R-48, R-49 (defined in the API repo's PRD); changed R-02 (a new menu item for all
roles) and R-09 (a language with UI text can't be deleted, in the mock too).

## Scope

In this repository, front end only: a new page, **UI text** (`/ui-text`), in the sidebar's "Language library"
group, with its API client (`CmsApi.uiTexts`) and the mock that follows the API's rules. The API, its rules and the
MCP tools are in the API's spec 043. The parent app does not change. The Library page does not change: UI text has no
tab there.

## Words used in this spec

As in the API's spec: **UI text** (one string of the parent app in one language, under the app's key), **English**
(the source), **translation**, and a translation's **state**: **Missing** (no translation), **Draft**, **Out of
date** (the English changed since), **Approved**.

## Clarifications

Bernhard's decisions and the build choices are recorded in the API's spec (Clarifications). Those that shape this
page:

- Its own page, "UI text", with a Strings tab and an Audit tab; no new tab on the Library page.
- The page works in the language chosen in its header (the current language). English shows the app's strings with
  the import; any other language shows each English string beside its translation and its state.
- Approval is an editor's, signed in; anyone signed in can download a language's file, `<code>.json`.
- Spaces at the start or end of a text are part of it, so the page shows them.
- A recording is optional; a UI text without one says "None", never "missing".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An editor imports the app's English file (Priority: P1)

**Why this priority**: every other story starts from the English strings.

**Independent Test**: on the English page, import a file, check the list.

**Acceptance Scenarios**:

1. **Given** no UI text, **When** an editor opens the English page, **Then** it says to import the app's English file;
   **When** they choose a file, **Then** a preview lists the new strings and nothing is saved until **Import**; after
   it, the strings show in the file's order with their spaces kept.
2. **Given** a file that isn't JSON or isn't a list of keys and texts, **When** it is chosen, **Then** the dialog says
   why and nothing is imported.
3. **Given** English strings, **When** an editor adds one by hand, **Then** it shows at the end of the list.

### User Story 2 - An editor translates a string (Priority: P1)

**Why this priority**: translations are what the feature exists for.

**Independent Test**: on another language's page, translate a string and add a recording.

**Acceptance Scenarios**:

1. **Given** English strings, **When** the French page opens, **Then** each English string shows beside its French
   translation or "Not translated".
2. **Given** an English string with a placeholder and a leading space, **When** an editor translates it keeping both,
   **Then** it is saved, and a recording can then be added to it.
3. **Given** an English string with translations, **When** an editor deletes it, **Then** the API's refusal is shown.

### User Story 3 - An editor reviews translations (Priority: P1)

**Why this priority**: only approved translations reach the app's file.

**Independent Test**: on the French page, filter by state, approve a draft and an out-of-date translation.

**Acceptance Scenarios**:

1. **Given** French translations in each state, **When** the page opens, **Then** each row shows its state as a chip
   with words, and the list filters by state ("All", "Missing", "Draft", "Out of date", "Approved", with counts).
2. **Given** a draft, **When** an editor edits it, **Then** **Approve** waits until the edit is saved; once saved,
   approving it shows it as approved, with who and when.
3. **Given** an out-of-date translation, **When** it is opened, **Then** it shows the English it was written for, and
   **Approve as is** approves it.

### User Story 4 - Staff see what each language needs (Priority: P2)

**Why this priority**: it steers the work but changes nothing.

**Independent Test**: the Audit tab.

**Acceptance Scenarios**:

1. **Given** several languages, **When** the Audit tab opens, **Then** it lists each language but English and
   retired ones with its counts; **When** a count that needs work is chosen, **Then** that language's strings open,
   showing those in that state.
2. **Given** a state filter, **When** another language is picked in the header, **Then** all its strings show again.

### User Story 5 - Anyone signed in downloads a language's file (Priority: P2)

**Why this priority**: it is how the work reaches the app.

**Independent Test**: "Download fr.json" as an editor and as a contributor.

**Acceptance Scenarios**:

1. **Given** the French page, **When** anyone signed in chooses **Download fr.json**, **Then** the file the API sends
   is saved byte for byte; a failure shows as a message.

### User Story 6 - Contributors read only (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a contributor, **When** the page opens, **Then** they see the strings and a read-only note, and no
   import, add, translate or edit buttons.

### Edge Cases

- No English UI text yet: the English page says to import the file; another language says to choose English and
  import it first; the audit says the same.
- No language to translate into: the audit says so.
- A state filter with no strings: "No <state> strings in <language>."
- A failed load: the error with "Try again".
- The page while the language list loads, fails or is empty: the header and picker stay, with what stands in for the
  page (as on the Library page).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The sidebar MUST show "UI text" (`/ui-text`) in the "Language library" group, after "Library", to all
  roles; the breadcrumb is "Language library › UI text".
- **FR-002**: The page MUST carry the language picker in its header, and the top bar MUST leave its own out there, as
  on the Library page.
- **FR-003**: The Strings tab MUST list the English strings in the file's order: on English, the key, the text and
  the recording; on another language, also its translation (or "Not translated") and the state chip.
- **FR-004**: Texts MUST be shown exactly as written, spaces at their ends kept (not collapsed), each marked with its
  language (`lang`).
- **FR-005**: On English, editors MUST be able to import the app's English file (choose, preview of new, changed and
  kept strings, then Import) and add one string by hand.
- **FR-006**: Editors MUST be able to translate a string, edit a string or translation, delete it (with a
  confirmation), and upload, replace or remove its recording; the API's refusals are shown as it words them.
- **FR-007**: On another language, the list MUST filter by state through `?show=` (`missing`, `draft`, `outOfDate`,
  `approved`); picking another language in the header shows all again, unless the audit picked it.
- **FR-008**: The dialog of a translation MUST show its state, who approved it and when, and for an out-of-date one the
  English it was written for; editors approve with **Approve** or **Approve as is**, which waits while an edit is
  unsaved.
- **FR-009**: The Audit tab (`?tab=audit`) MUST list each language's counts of missing, draft, out-of-date and
  approved strings; each count that needs work opens that language's strings in that state.
- **FR-010**: Everyone signed in MUST be able to download the chosen language's file, saved as the API sends it.
- **FR-011**: Contributors MUST see the page read-only.
- **FR-012**: `CmsApi.uiTexts` MUST call the API's `/api/ui-texts` routes (list, create, update, remove, recordings,
  import preview and import, approve, audit, export) and decode the answers, refusing an unknown state.
- **FR-013**: The mock MUST follow the API's rules: import order and kept strings, placeholders, delete refusal,
  states, approval keeping the update time, audit, export, contributor refusals, and a language with UI text that
  can't be deleted.
- **FR-014**: A library snapshot that lists UI text items MUST decode (the API's snapshots hold them).
- **FR-015**: The page MUST load lazily, like every section, and the start-up JavaScript MUST stay within 150 kB gzip.

### Key Entities

- **UiText**, **UiTextImport**, **UiTextAudit**, **UiTextExport**: as the API sends them (API spec, data model).
- **A row of the page**: an app key with its English and the chosen language's translation, or none.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An editor imports the app's 139 English strings and sees them in the file's order in one preview and
  one import.
- **SC-002**: Every acceptance scenario above has a test; the page has no automated accessibility violations in its
  states, review and audit.
- **SC-003**: `npm run verify` passes, the start-up JavaScript within 150 kB gzip.

## Assumptions

- The API of spec 043 is deployed with this web app: the API's snapshots hold UI text, which an older web app refuses.
- The page is for staff on a desktop browser, like the rest of the CMS.

## Out of scope

- UI text on the Library page or the Languages page.
- Anything in the parent app; a review step for other library types; AI in the CMS.
