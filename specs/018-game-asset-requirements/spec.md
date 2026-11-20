# Feature Specification: Game asset requirements (results, builder, versions)

**Feature Branch**: `clt-129` (from `main` at `53a0fa5`)

**Created**: 2026-11-18

**Status**: Draft

**Jira**: [CLT-129](https://curiouslearning.atlassian.net/browse/CLT-129) ("F26 · Game asset requirements")

**Input**: CLT-129; Miguel's decisions D1-D11 (2026-11-09; D3 makes a CMS screen required); the API spec
`027-game-asset-requirements` in `cl-cms-express-api`; and the CLT-129 code built with Bernhard on this branch
(2026-11-12 to 2026-11-18), before this spec. **This spec describes exactly what that code does.** Open
product questions keep the code's current answer as a PIN (see the contract's
[Open questions](contracts/game-asset-requirements-contract.md#open-questions-pin)). Both repos share
[contracts/game-asset-requirements-contract.md](contracts/game-asset-requirements-contract.md).

## Scope

In this repository, front end only:

- Three pages under Content versions, in a new lazy feature `src/features/requirements/`: **Asset requirements**
  (results, `/inventory/requirements`), **Requirement versions** (`/inventory/requirements/:engine/versions`) and
  **Edit requirements** (the builder, `/inventory/requirements/:engine/edit`, admins only). `?book=` picks a book's list.
- An **Asset requirements** button on Content versions (`/inventory`).
- The engine and core upload cards on **Upload content** keep a note saying what became of the ZIP's
  `asset-requirements.json`.
- The API client for the contract: `RequirementsApi` in `CmsApi`, its types, the HTTP client and the mock; the upload
  calls for engines and cores return the contract's `requirements` too.

Out of scope, with the reason:

- **Where the screens finally live**: under Content versions until CLT-132 builds the game's own screen (PIN #20).
- **A readiness percentage** (A10, CLT-135) and **listing matched items** (A9): not in the contract.
- **Pushing missing items to a recording worklist** (D8): CLT-125 doesn't exist.
- **Any API behaviour**: spec 027 owns it.

## Ticket requirements mapping

| Source | Requirement |
|---|---|
| D3: admins edit lists in a builder like the schema builder; versions, activation, log | US2, US3; FR-010 to FR-025 |
| D6: per game per language, what is needed, available, missing, and failing; the version used | US1; FR-001 to FR-009 |
| D6: a dry run checks an unsaved list | US4; FR-018 |
| D4: a ZIP's file is a version an admin approves; admins import a file by hand | US5, US6; FR-021, FR-022, FR-026 to FR-028 |
| CLT-129 "each game declares required asset types and lists" | US2 |

## Clarifications

### Sessions 2026-11-12 to 2026-11-18 (with Bernhard, while CLT-129 was built)

- Q: Where do the screens go? → A: under Content versions, reached by an "Asset requirements" button (PIN #20).
- Q: Which language does the results page start in? → A: the header's language; a link's `?language=` wins (N8).
- Q: Which books can be picked? → A: only books with an uploaded version, by title; the API checks no other (N7).
- Q: What does a game with no list show? → A: an explicit note from the API's `no-requirements` answer; unknown games,
  books and languages show the API's error (finding 15).
- Q: How is a book's rule shown? → A: "Book: replaces the game's rule" or "Book: added" (#15).
- Q: What does the builder start from? → A: the latest saved version, or `?from=N`; a game with none starts from its
  built-in draft, else empty. It says which, and offers the active version when it started from another one.
- Q: Unsaved edits? → A: the page's own links ask before discarding, and so does closing the tab; the app's side menu
  can't be blocked, as in the schema builder.
- Q: A number field left empty? → A: an error under the field; dry run, save and download wait (finding 10).
- Q: Where is a ZIP's version that nobody activated shown? → A: on the upload card that uploaded it, on its versions
  page, and on the results page (finding 9; PIN #22).
- Q: The dry run's language? → A: English, else the first language offered (it doesn't follow the header).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what a language has and lacks for a game (Priority: P1)

Anyone signed in opens Content versions → Asset requirements, picks a game, a book if the game has books, and a
language, and sees for each rule what is needed, what matches, what passes, what is short, and which items fail.

**Why this priority**: it is what the feature is for.

**Independent Test**: `RequirementsPage.spec.tsx` against the mock API, plus jest-axe.

**Acceptance Scenarios**:

1. **Given** Content versions, **Then** an "Asset requirements" button opens `/inventory/requirements`.
2. **Given** the page, **Then** it has the selects Game ("Title (slug)" for every game), Book ("The game only" plus each
   uploaded book of the game as "Title (slug)"; "This game has no books" and disabled for a game without books) and
   Language ("Name (code)" for each language offered); picking one updates the address, and picking a game clears the
   book.
3. **Given** the header's language is Spanish and the address names none, **Then** the page checks Spanish; when the
   header changes, the page follows; `?language=en` wins over the header.
4. **Given** a game, or a game and book, with no list in use, **Then** a note reads "This game has no requirements list
   in use yet." or "Neither the game nor this book has a requirements list in use yet.", and for admins adds ' Use "Edit
   game list" to write one.' or ' Use "Edit game list" or "Edit book list" to write one.'
5. **Given** a list in use, **Then** the overall status shows as a badge (`complete`, `warnings`, `blocking`), a line
   says "Game list: version 2, saved by an admin" (and for a book "· Book list: …", or "none"), and a table has the
   columns Rule (label, key, and the rule's note if any), From, Type, Needed ("every item" under it when every item must
   pass), Matching, Passing, Short, Status and Failing items.
6. **Given** a book's rule, **Then** From reads "Book: replaces the game's rule" or "Book: added"; a game's rule reads
   "Game".
7. **Given** a rule with failing items, **When** I press "Show N", **Then** each item is listed with what it fails: "no
   recording (blocking)", "6 characters (warning)", "6 stones (warning)" or "not split into stones yet (warning)"; the
   button reads "Hide N" and has `aria-expanded`. A rule with none shows "none".
8. **Given** `?book=` names a book that was never uploaded, **Then** the Book select shows "<slug> (not uploaded)" and
   the page shows the API's error `Unknown book "<slug>" for engine "<engine>"`. An unknown `?language=` is shown as its
   code, with the error `Unknown language "<code>"`.
9. **Given** the page, **Then** "Game list versions" is always there, "Book list versions" when a book is picked, and
   for admins "Edit game list" and "Edit book list".

---

### User Story 2 - Admins edit a list in the builder (Priority: P1)

An admin edits a game's or a book's list, rule by rule, and saves it as a new version.

**Why this priority**: lists are CMS-owned (D3); without the builder only files and ZIPs can make them.

**Independent Test**: `RequirementsBuilderPage.spec.tsx` against the mock API, plus jest-axe.

**Acceptance Scenarios**:

1. **Given** a non-admin, **When** they open `/inventory/requirements/:engine/edit`, **Then** it is refused, as other
   admin pages are.
2. **Given** a list with saved versions, **Then** the form starts from the latest and says "Editing from version N,
   <where from>." with an "Active" or "Not active" badge and "Latest"; with `?from=M`, it starts from version M and adds
   "; the latest is version N"; when the version isn't active, a link reads "Start from the active version (A) instead",
   or "No version is active yet." An unknown `?from` starts from the latest.
3. **Given** a game with no saved version, **Then** the form starts from its built-in draft ("Started from the built-in
   draft: this game has no saved version yet.") or empty ("Started from an empty list: nothing is saved for it yet."); a
   book with none starts empty.
4. **Given** a rule card, **Then** it has Key, Label, Item type (Letters, Sounds, Syllables, Words, Sentences), "Only
   items tagged (words only)" (disabled unless Words), "Only items used by app (id)", Minimum count, "Which items must
   pass" ("At least the minimum count" or "Every matching item (the minimum is a floor)"), Audio required ("No", "Yes,
   blocking", "Yes, as a warning"), "Longest text (characters as a reader sees them, empty for no limit)" with "Too long
   is", and "Most stones (words only, empty for no limit)" with "Too many stones is" (disabled unless Words with a
   number); and the buttons Up, Down and Remove named "Move rule N up", "Move rule N down", "Remove rule N".
5. **Given** "Add rule", **Then** a new rule `rule-N` is added: Words, minimum 0, audio blocking, no limits.
6. **Given** an empty or non-whole Minimum count, **Then** "Enter a whole number, 0 or more" shows under it (the field
   is `aria-invalid` and described by it); a Longest text or Most stones that isn't empty or a whole number of 1 or more
   shows "Enter a whole number, 1 or more, or leave it empty"; while any error shows, Run dry run, Save and Download are
   disabled and "Fix the fields with an error message first." shows.
7. **Given** a valid form, **When** I press "Save as new version", **Then** the list is saved with the latest version
   as `baseRevision`, a toast says "Saved version N, now active" or "Saved version N. Activate it on the versions page
   to use it", and the versions page opens. An API refusal (for example a stale save) shows the API's message in an
   error toast.
8. **Given** unsaved edits, **When** I follow "Versions", "Back to results" or "Start from the active version", **Then**
   a dialog asks "Discard your changes?" ("Your edits to this list are not saved.", Discard); Cancel stays; closing or
   reloading the tab warns too.
9. **Given** a book's builder, **Then** the description adds "A book rule replaces the game's rule with the same key;
   other book rules are added."

---

### User Story 3 - Versions, activation and the change log (Priority: P2)

Anyone signed in sees every version of a list and its log; an admin activates one.

**Why this priority**: activation is how a saved version takes effect, but the first one activates itself.

**Independent Test**: `RequirementVersionsPage.spec.tsx` against the mock API, plus jest-axe.

**Acceptance Scenarios**:

1. **Given** a list's versions, **Then** a table lists them newest first: Version (with an "active" badge), Where from
   ("saved by an admin", "imported from a file", "from an uploaded ZIP"), Note ("none" when empty), Rules (count),
   Saved, By, and the actions.
2. **When** I press "Show rules", **Then** the version's rules show in a table (Rule, Type, Which items, Needed,
   Checks), and the button reads "Hide rules" with `aria-expanded`.
3. **Given** an admin and a version that isn't active, **When** they press "Activate", **Then** a dialog asks "Make
   version N the active one?" ("From now on, <scope> is checked against version N. You can switch back at any time.");
   on Activate a toast says "Version N is now active" and the table reloads. Others see no Activate button.
4. **Given** the change log, **Then** it lists "Saved version N (<where from>): <note>" and "Activated version N (was
   M)", newest first, with when and who; "Nothing yet." when empty.
5. **Given** no versions, **Then** "No versions saved yet." shows, plus " The game uses its built-in draft, if it has
   one." for a game.
6. **Given** the page, **Then** "Back to results" is there, and "Edit list" for admins.

---

### User Story 4 - Dry run in the builder (Priority: P2)

**Independent Test**: `RequirementsBuilderPage.spec.tsx`.

**Acceptance Scenarios**:

1. **Given** the Dry run card ("Checks this unsaved list against one language. Nothing is stored."), **When** I pick a
   language (select named "Dry-run language") and press "Run dry run", **Then** the result table of US1 shows for the
   unsaved list; nothing is saved.
2. **Given** the API refuses the list, **Then** its message shows in an error toast.

---

### User Story 5 - Download and import a requirements file (Priority: P2)

**Independent Test**: `RequirementsBuilderPage.spec.tsx`.

**Acceptance Scenarios**:

1. **When** I press "Download as asset-requirements.json", **Then** a file `asset-requirements.json` holds
   `{ formatVersion: 1, note, rules }` for the form as it is.
2. **When** I import a file with "Import a file", **Then** a toast says "Imported as version N" (", now active" when it
   is) or "Same rules as version N: nothing saved", and the versions page opens.
3. **Given** a file that isn't JSON, **Then** the toast says "That file is not JSON"; an API refusal shows its message.

---

### User Story 6 - What became of a ZIP's requirements file (Priority: P3)

**Independent Test**: `UploadCards.spec.tsx`, `RequirementVersionsPage.spec.tsx`, `RequirementsPage.spec.tsx`.

**Acceptance Scenarios**:

1. **Given** an engine or core upload whose ZIP's file was saved, **Then** a note under the card's button reads "The
   ZIP's asset-requirements.json was saved as version N of the requirements list. It isn't used until an admin
   activates it." with a link "Requirement versions" to that list's versions.
2. **Given** a file equal to a version, **Then** the note reads "… matches version N of the requirements list, so no new
   version was saved." with the same link.
3. **Given** a refused file, **Then** an alert reads "The ZIP's asset-requirements.json was not used: <reason>"; a failed
   save reads "… could not be saved: <reason>"; neither has the link.
4. **Given** a ZIP without the file, or a language pack, **Then** no note shows. The upload's toast is unchanged. The note
   stays until the card's next upload.
5. **Given** a ZIP's version newer than the active one, or with none active, **Then** the versions page says "Version N
   came with a ZIP uploaded by <email> and isn't used yet." plus "Activate it below to check against it." for admins or
   "An admin can activate it." for others; the results page says "Version N of the game (or book) list came with an
   uploaded ZIP and isn't used until an admin activates it." with a link to that list's versions.

### Edge Cases

- A link with `?engine=` for a game that isn't listed: the check shows the API's `Unknown engine` error.
- The header's language is still loading: the results page shows its loading state, not a note.
- The waiting-version lookup fails: no note; the results still show.
- An admin went back to an older version on purpose: a newer ZIP version still shows as waiting (PIN #22).
- A save refused because the list changed meanwhile: the API's message shows, and the form keeps the edits.
- The API is older and sends no `requirements` in an upload answer, no `replaces` or no `note`: they read as null, false
  and null.

## Requirements *(mandatory)*

### Functional Requirements

**Results page**

- **FR-001**: Content versions MUST link to `/inventory/requirements` with an "Asset requirements" button; the three
  pages MUST load on demand, outside the start-up bundle.
- **FR-002**: The results page MUST offer every game, the game's uploaded books only (from the inventory's core items,
  by title, in slug order), and the languages offered by the language registry; `?engine=`, `?book=` and `?language=`
  keep the choice in the address (replaced, not pushed), and picking a game clears the book.
- **FR-003**: The language MUST be `?language=` if given, else the header's language, else the first language offered.
- **FR-004**: A `?book=` that isn't an uploaded book MUST show as "<slug> (not uploaded)", and a `?language=` that isn't
  offered as its code.
- **FR-005**: The page MUST show the API's `no-requirements` answer as the notes of US1.4, and any error (unknown game,
  book or language) as the API's message.
- **FR-006**: A check result MUST show the overall status badge, which lists were used ("version N, <where from>" or
  "none"), and the rule table of US1.5, with "The list has no rules." for an empty list.
- **FR-007**: From MUST read "Game", "Book: replaces the game's rule" or "Book: added".
- **FR-008**: Failing items MUST be behind a "Show N" / "Hide N" toggle with `aria-expanded`, each item with its failed
  checks described as in US1.7.
- **FR-009**: The page MUST link to the game's versions, the book's versions when a book is picked, and for admins to
  both builders.

**Builder**

- **FR-010**: The builder MUST be for admins only.
- **FR-011**: It MUST start from the latest saved version or `?from=N`, else (a game) the built-in draft, else empty,
  and say which as in US2.2 and US2.3. A save MUST always send the latest version as `baseRevision` (null when none).
- **FR-012**: Each rule MUST be edited with the fields of US2.4; tags and stones only for Words; the severity selects
  disabled while their limit is empty.
- **FR-013**: Rules MUST be addable (US2.5), removable and movable up and down.
- **FR-014**: Number fields MUST be validated as in US2.6, with the error under the field, and block dry run, save and
  download while any is wrong.
- **FR-015**: The rule sent MUST have its key and label trimmed, a tag only for Words, `usedBy` only when given,
  `allMustPass` only when true, and its checks in the order audio, longest text, stones.
- **FR-016**: Saving MUST show the toasts of US2.7 and open the versions page; any refusal MUST show the API's message.
- **FR-017**: With unsaved edits, the page's own links MUST ask before discarding (US2.8), and closing or reloading the
  tab MUST warn.
- **FR-018**: The dry run MUST check the unsaved list against one picked language (English first, else the first
  language offered) and show the result table; nothing is stored.
- **FR-019**: The note field ("Note (what changed and why)") MUST be sent trimmed.

**Versions page**

- **FR-020**: The versions page MUST list versions and the change log as in US3, with "Show rules" per version.
- **FR-021**: Admins MUST be able to activate a version that isn't active, after the confirmation of US3.3.

**Files**

- **FR-022**: Download MUST produce `asset-requirements.json` as `{ formatVersion: 1, note, rules }`; import MUST send
  the parsed file and report as in US5.

**ZIP files**

- **FR-023**: The engine and core upload cards MUST keep the note of US6.1 to US6.4 until their next upload.
- **FR-024**: The versions and results pages MUST show a waiting ZIP version as in US6.5: the newest version from a ZIP
  newer than the active one, or any when none is active.

**API client and mock**

- **FR-025**: `CmsApi.requirements` MUST implement the contract's routes: `get`, `versions`, `version`, `save`,
  `activate`, `log`, `check`, `dryRun`, `importFile`. Decoders MUST refuse unknown enum values, and default a missing
  `allMustPass` to false, `note` and `measured` to null and `replaces` to false.
- **FR-026**: `uploads.uploadEngine` and `uploadCore` MUST return `{ item, requirements }` (null when the server sends
  none; an unknown outcome refused); `uploadLanguagePack` keeps returning the item.
- **FR-027**: The mock MUST keep versions, activations and the log as the API does (only a first version activates
  itself, never a ZIP's), merge a book's list with `replaces`, answer `no-requirements`, refuse unknown languages and
  books that were never uploaded, and say its uploads carry no requirements file. Its check reports 0 matching items
  (PIN: it doesn't read the mock library).
- **FR-028**: Session expiry MUST guard the requirements calls as it guards the others.

**Accessibility**

- **FR-029**: Every field MUST have a label; toggles MUST have `aria-expanded`; a field's error MUST be tied to it
  (`aria-invalid`, `aria-describedby`); the refused-file note on an upload card MUST be an alert, the other notes plain
  notes. (The automated jest-axe check of the three pages is task T005.)

### Key Entities

- **Requirement list, version, log entry, check result, checked rule**: the contract's resources (section 3).
- **Rule draft**: a rule as the form edits it, every field a string, so inputs can be half-typed.
- **Uploaded book**: a game's book with at least one uploaded version: slug and title.
- **Requirements upload notice**: what became of a ZIP's file (contract section 8).

## Success Criteria *(mandatory)*

- **SC-001**: An editor sees what English lacks for FTM in three interactions from Content versions (button, game,
  language).
- **SC-002**: With the mock API, every acceptance scenario above maps to a passing `it(...)` case; `npm run verify`
  passes at every commit; initial JS stays within 150 kB (the pages are lazy).
- **SC-003**: No game without a list ever shows as complete or as an error page; no reserved-but-not-uploaded book is
  offered.

## Assumptions

- The API ships the contract as written (spec 027).
- The inventory lists every uploaded item with its book's title.
- What the code leaves for later (plan.md, "Known limitations") is not a requirement of this spec.
