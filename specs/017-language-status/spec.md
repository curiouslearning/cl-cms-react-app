# Feature Specification: Language status (draft, active, retired), script, direction and completeness

**Feature Branch**: `017-language-status` (from `main`)

**Created**: 2026-11-09

**Status**: Draft

**Jira**: [CLT-122](https://curiouslearning.atlassian.net/browse/CLT-122) ("[CMS] F1 · Language registry: add "retired"
state", epic CLT-152)

**Input**: CLT-122 and the settled API contract [contracts/language-status-contract.md](contracts/language-status-contract.md)
(copied verbatim from the orchestrator; the product and UI decisions in it are not reopened). The back end
(`cl-cms-express-api`) implements the same contract in parallel, so this work is built against the in-app mock API first.

## Scope

In this repository, front end only:

- The **Languages page** (`/languages`) shows each language's **status** ("In setup", "Active", "Retired"), script and
  completeness counts, filters by status, and offers row actions driven by the language's `allowedTransitions`.
- The **add/edit language form** gains **Script** and **Direction**, and, on create, the option to **seed the asset lists
  from the English template**.
- **Retired languages are hidden from every language picker** (global current-language picker, manifests, upload, app
  contents), through one shared selector.
- New client code for the contract in `CmsApi`, `types.ts`, the HTTP client (`src/shared/api/http/`) and the mock
  (`src/shared/api/mock/`). The mock implements the full contract so the UI is built and tested before the back end ships.

Out of scope (each with its reason):

- **Transition rules**: owned by the API's state machine and delivered as `allowedTransitions`; the front end never
  duplicates them (FR-004).
- **"UI strings" count** (needs CLT-124) and **"Native reviewed %"** (no data source): not in the contract.
- **Blocking writes into a retired language's words, graphemes or library**: not blocked in this ticket (contract).
- **Per-language text direction in editors**: every text field that edits language text already sets `dir="auto"`
  (words, graphemes, phonemes, syllables, sentences, library filter), which resolves direction from the text itself.
  The contract says to use `direction` only where a `dir` attribute is already driven by the language; none is, so no
  editor changes (research R6).
- **Any API change**: none requested. The contract is the API team's.

## Ticket requirements mapping

CLT-122's acceptance criteria are not repeated in the contract file; the contract's "Frontend behaviour" section is the
requirement set. Each of its bullets maps to a requirement below.

| Contract bullet | Requirement |
| --- | --- |
| Languages page: filter chips, columns, note | FR-001, FR-002, FR-003 |
| Row actions from `allowedTransitions`; retire confirmation; 409 shown | FR-004, FR-005, FR-006 |
| Add/edit form: fields, helper text, seed checkbox, button | FR-007 to FR-010 |
| Pickers hide retired; stored retired language falls back | FR-011 to FR-013 |
| Completeness counts (AC4) | FR-002 |
| Direction where a `dir` attribute is supported | Out of scope (R6) |

## Clarifications

### Session 2026-11-09

Settled by the contract (not reopened): the status model and labels, "retire instead of delete", creation as `draft`,
any editor may change status, reactivation, picker hiding, script and direction values and defaults, completeness
counts from the library registry, seeding as a separate idempotent call. Decisions taken here:

- D1: Native name and Description stay on the form and the contract's `Language` resource ("existing fields stay
  unchanged"). The table drops their columns (the contract's column list omits them); they remain editable. (Q: product
  may want them back as a secondary line; flagged in the report.)
- D2: "Add language" button on the page and the form's submit "Create language" (contract) replace today's "Add language"
  submit; the page button stays "Add language".
- D3: Drafts ("In setup") **are** shown in pickers: the contract's picker query is `status=draft,active`.
- D4: The status filter is a toggle group (`role="group"`, exclusive buttons with `aria-pressed`), not tabs, because
  it filters one table rather than switching panels. Counts in the chip labels are totals over the loaded list.
- D5: Status is shown as a `StatusChip` with the text label always visible (never colour alone).
- D6: The Delete button keeps its client-side guard (games in production or development); its hint gains "Retire it
  instead". A delete the API refuses with 409 (library content) shows the API message, which ends "; retire it instead".
- D7: A retired language that a stored manifest or a content form already references stays selectable **as the
  current value only** (as the app-contents selects already do for an unknown value), so an existing record never
  shows an empty select.

## User Scenarios & Testing

### User Story 1 - See every language's status and completeness (Priority: P1)

An editor or contributor opens Languages and sees all languages with a status chip, script and counts of letters,
phonemes, words and sentences, and can filter by status.

**Why this priority**: it is the screen the whole ticket changes.

**Independent Test**: `LanguagesPage.spec.tsx` against the mock API, plus jest-axe.

**Acceptance Scenarios**:

1. **Given** 5 languages (3 active, 1 in setup, 1 retired), **When** I open `/languages`, **Then** a group named "Filter
   by status" shows "All 5", "Active 3", "In setup 1", "Retired 1" (middle dots as in the contract), "All" pressed.
2. **Given** the group, **When** I press "Retired", **Then** only retired rows show, that button is pressed and the others are
   not; pressing "All" restores the list. Keyboard: Tab reaches the group, Space/Enter toggle.
3. **Given** a row, **Then** it shows the display name with "`code` · script" beneath, a status chip with its text, Letters,
   Phonemes, Words, Sentences, In production, In development (counts as numbers, 0 included).
4. **Given** a status filter that matches nothing, **Then** an empty-state message appears instead of an empty table.
5. **Given** the table, **Then** the note "Word counts show items in the language library; the target set is 500–1,000
   words per language." appears under it.
6. **Given** the list fails to load, **Then** the error and the existing retry appear.

### User Story 2 - Change a language's status (Priority: P1)

An editor activates, moves to setup, retires or reactivates a language from its row.

**Independent Test**: `LanguagesPage.spec.tsx` (actions, confirm, errors) and `LanguageRowActions.spec.tsx`.

**Acceptance Scenarios**:

1. **Given** an "In setup" row with `allowedTransitions` `["active","retired"]`, **Then** its actions are Edit,
   "Activate", "Retire", Delete, in that order. An Active row shows "Move to setup" and "Retire"; a Retired row shows
   "Reactivate" only (plus Edit and Delete). The buttons come from `allowedTransitions`, not from the current status.
2. **Given** I press "Activate", **Then** `POST /api/languages/:code/status` runs with `active`, the row updates, a
   toast confirms ("Language "xx" is now Active"), and the header picker is refreshed.
3. **Given** I press "Retire", **Then** a confirm dialog titled "Retire language "xx" (Name)?" shows the text "A
   language with content is retired, not deleted: its assets stay in the language library and it disappears from pickers
   and new manifests."; Cancel changes nothing; Retire confirms. Focus moves into the dialog, returns to the row's action
   (or the table) on close, and Escape cancels.
4. **Given** the API answers 409 or any error, **Then** its message is shown in an error toast and the row is unchanged.
5. **Given** a contributor, **Then** no status action or Edit/Delete is shown (read-only, as today).
6. **Given** a language whose `allowedTransitions` is empty, **Then** no transition button is shown.

### User Story 3 - Create or edit a language with script and direction, optionally seeding (Priority: P1)

**Independent Test**: `LanguageForm.spec.tsx`, `languageRules.spec.ts`.

**Acceptance Scenarios**:

1. **Given** `/languages/new`, **Then** the form has Display name, Language code (helper text "Cannot be changed after
   creation"), Native name, Description, Script (Latin, Bengali, Arabic; default Latin), Direction (LTR, RTL; default
   LTR), and an unchecked checkbox "Seed asset lists from the English template", and the button "Create language".
2. **Given** valid input, **When** I create, **Then** the language is created (as "In setup"), the page returns to the list, and
   a toast says it was created.
3. **Given** the checkbox is ticked, **When** the create succeeds, **Then** `seed-from-template` is called right after, and the
   toast reports the created counts ("Seeded 120 words and 40 sentences from the English template").
4. **Given** the create succeeds but the seed fails, **Then** the language exists, the list is shown, and an error toast
   says the seed failed (with the API message) and that it can be retried from the language's Edit form (R4).
5. **Given** an existing language, **Then** the code is disabled with the helper text; Script and Direction are editable and
   saved with `PATCH`; the seed checkbox is not offered.
6. **Given** an invalid or missing display name or code, **Then** the existing validation messages show.

### User Story 4 - Retired languages disappear from pickers (Priority: P2)

**Independent Test**: provider, selector, manifest, upload and app-contents specs against the mock.

**Acceptance Scenarios**:

1. **Given** a retired language, **Then** the global current-language picker, the manifest editor's "Language code" select,
   the upload page's language select and the app-contents language selects do not list it; "In setup" and "Active" are listed.
2. **Given** the stored current language is retired, **Then** the app works in the first non-retired language (English
   first, as today), and the stored value is not overwritten until the user chooses.
3. **Given** a manifest or app content that already points at a retired language, **Then** its select still shows that value (D7).
4. **Given** I retire the language I am working in, **Then** the picker updates at once and the app falls back (US4.2).
5. **Given** the manifest editor, **Then** a retired language cannot be chosen from the picker; if the API still refuses
   (409 `Language "xx" is retired`), its message is shown and the draft is unchanged.

### Edge Cases

- Counts missing for a language (older API): decode defaults to 0 and the status to `active` (R2).
- A status filter selected, then the only matching row changes status: the row leaves the filtered view and counts update.
- Two editors change status at once: the API's 409 message is shown; the list reloads on any failure.
- Very long display names: the cell wraps, no horizontal page scroll at phone width (the table scrolls in its container).

## Requirements

### Functional Requirements

- **FR-001**: The Languages page MUST show filter chips "All N · Active N · In setup N · Retired N" as an exclusive toggle
  group named "Filter by status" (WCAG 2.2 AA: `aria-pressed`, keyboard, visible focus), counting over all languages.
- **FR-002**: The table MUST have columns Language (display name, then "`code` · script"), Status (chip with text), Letters
  (`counts.graphemes`), Phonemes, Words, Sentences, In production, In development, and Actions (editors only).
- **FR-003**: A note under the table MUST read: "Word counts show items in the language library; the target set is
  500–1,000 words per language."
- **FR-004**: Row actions MUST be Edit, then one button per entry of the language's `allowedTransitions`, then Delete. The
  labels are fixed by target status and source: draft to active "Activate", active to draft "Move to setup", to retired
  "Retire", retired to active "Reactivate". The front end MUST NOT encode which transitions are valid.
- **FR-005**: "Retire" MUST ask for confirmation with the contract text (US2.3); the other transitions run directly.
- **FR-006**: A transition calls `POST /api/languages/:code/status`; success updates the list and refreshes the shared
  language list (pickers); any error message from the API is shown to the user and the list reloads.
- **FR-007**: The form MUST have Display name, Language code (helper text "Cannot be changed after creation", disabled on
  edit), Script select (Latin, Bengali, Arabic), Direction select (LTR, RTL) and the existing Native name and Description.
- **FR-008**: On create only, a checkbox "Seed asset lists from the English template" (unchecked by default) MUST call
  `POST /api/languages/:code/seed-from-template` after a successful create and report `{ words, sentences }` created.
- **FR-009**: The submit button MUST read "Create language" on create and "Save changes" on edit.
- **FR-010**: Create sends `script` and `direction` (never `status`); edit sends `script` and `direction` via PATCH.
- **FR-011**: One shared hook (`usePickableLanguages`) MUST fetch `GET /api/languages?status=draft,active`, and every picker
  MUST use it or the provider built on it; no picker filters by `retired` on its own.
- **FR-012**: The current-language provider MUST fall back to the first pickable language when the stored one is not
  pickable, without overwriting the stored value.
- **FR-013**: A select whose current value is a language outside the pickable list MUST still show that value (D7).
- **FR-014**: The API client MUST implement the contract exactly: `Language` gains `status`, `allowedTransitions`, `script`,
  `direction`, `counts`; `list` takes an optional status filter; `create`/`update` accept `script` and `direction`;
  `setStatus` and `seedFromTemplate` are added; errors map through the existing transport.
- **FR-015**: The mock API MUST implement the contract end to end (filter, defaults, `draft` on create, state machine for
  `setStatus` with the contract's 409 text, seeding rules and 409, counts from the mock library, manifest refusal of a
  retired language, DELETE 409 text), so the UI is tested without the back end.
- **FR-016**: Accessibility: every page and dialog keeps a jest-axe check with zero violations; status is conveyed by text
  as well as colour; the retire confirm dialog traps and restores focus.

### Key Entities

- **Language**: code, names, description, `status` (`draft | active | retired`), `allowedTransitions`, `script`,
  `direction`, `counts` (graphemes, phonemes, words, sentences) and, from the existing games count, in production and
  in development.
- **Seed result**: `{ words, sentences }` created counts.

## Success Criteria

- **SC-001**: An editor can retire a language from its row in two interactions (button, confirm) and sees it vanish from
  every picker without a reload.
- **SC-002**: With the mock API, every scenario above passes; `npm run verify` passes at every commit; initial JS stays
  within the 150 kB budget (the Languages page is already lazy).
- **SC-003**: Zero frontend copies of the transition table: a repo-wide search for the status pairs finds only the
  mock (a test double mirroring the API), never `src/features/`.

## Assumptions

- The back end ships the contract as written; field and message names are final.
- Status filter counts are computed client-side from the full list the page already loads.
- The mock's state machine and seeding mirror the API for tests only; the UI never imports them.
