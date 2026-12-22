# Feature Specification: Small web fixes from the test of `develop`

**Feature Branch**: `150-small-web-fixes` (from `origin/develop` at `066b9d3`)

**Created**: 2026-12-22

**Status**: Ready (clarified)

**Input**: Git Issue #150 in curiouslearning/cl-cms-express-api, "Small web fixes from the develop test: sideways
scroll, Goes live, N lang, slug confirm, icons, focus, wording": fix the small display, wording and accessibility
faults found when testing `develop`. Each part stands alone.

**Issue**: #150 in curiouslearning/cl-cms-express-api; the folder number matches it. Web only: the API does not change.

**Requirements touched**: R-46 (no sideways scroll; focus after a delete; buttons that name their game; a confirmation
read once), R-02 (the sidebar's items), R-29 (the Apps tab's "Goes live" line), R-17 and R-19 (Content versions: the
language count, the version buttons' names), R-16 (slug reservation), R-18 (the upload page's wording), R-09 (delete a
language), R-47 (UI text's wording), R-10 (a library item's audio).

## Scope

The issue's seven parts, as they stand on `develop` at `066b9d3`:

1. **No page scrolls sideways** (US1): hidden text for screen readers is 1 px, not 100% of the page, and a table that
   scrolls sideways keeps its hidden text inside it. Library's overflow is traced: the same 100% hidden text, in the
   detail panel's status line (`AssetDetail.tsx`).
2. **"Goes live" only on apps that are on** (US2).
3. **"N lang" counts languages**, not language-pack versions (US3).
4. **The slug's format is checked before the "permanent" confirmation**, for engine and core slugs (US4).
5. **Icons for UI text and Activity library** in the sidebar (US5).
6. **Focus after deleting a language; Content versions' buttons name their game** (US6).
7. **Leftover wording** (US7): the upload page's "Languages tab", UI text's empty text for contributors, the Add
   string dialog's title once saved, and the audio removal's confirmation read twice.

Out of scope: #151 (refusals shown on their field, `maxLength`, every problem of the language form at once; it builds
on this branch's slug check); #152 (the API's documents); the "Pinned by" badge (#148); the API; merged spec folders.

## User Scenarios & Testing

### US1: No page scrolls sideways (P1)

Text meant only for screen readers is kept in the page, clipped to nothing. It is drawn 1 px by 1 px; MUI reads a
number from 0 to 1 in `sx` as a fraction, so `width: 1` made it as wide as its containing block. Placed absolutely, it
also escapes a table's sideways scroll box unless that box is positioned.

**Independent Test**: at a 1,024 px window, Languages, Users, MCP & developer tools, UI text, Library and a language's
Apps tab are no wider than the window (`document.documentElement.scrollWidth` equals `clientWidth`). The page sitting
shifted left after a dialog closes, with the sidebar out of view, follows from the same overflow: the dialog gives
focus back to its opener, and an opener past the window's edge (the "Actions" column) scrolls the page sideways to it.

**Acceptance Scenarios**:

1. **Given** hidden text (the "Actions" column header, a dialog's hidden description, Library's detail-panel status,
   a launch reason in a contents table), **When** it is drawn, **Then** it is 1 px by 1 px, from one shared style.
2. **Given** a table wider than its card (it scrolls sideways inside it), **When** it holds hidden text, **Then** the
   hidden text stays inside the table's scroll box (the box is positioned), so the page doesn't widen.
3. **Given** a 1,024 px window, **When** Languages, Users, MCP & developer tools, UI text, Library or a language's Apps
   tab shows, or a dialog opened from the "Actions" column on Languages or Users closes, **Then** the page doesn't
   scroll sideways and the sidebar stays in view (checked by hand in a browser: jsdom has no layout).
4. **Given** hidden text, **When** a screen reader reads the page, **Then** it is still read (it stays in the
   accessibility tree).

### US2: "Goes live" only on apps that are on (P1)

**Independent Test**: on a language's Apps tab in the mock, switch an app off: its line no longer says "Goes live";
switch it on again: the line comes back.

**Acceptance Scenarios**:

1. **Given** an app whose state is on, with packs, **When** its row shows, **Then** its line ends "· Goes live:
   <packs>" (for example "Engine v1 · Book v1 · Language v1").
2. **Given** an app that is off, or removed, **When** its row shows, **Then** its line has no "Goes live" (it says
   only the engine and book).
3. **Given** an app that is on but kept out by a problem ("Not published"), **When** its row shows, **Then** its line
   keeps "Goes live: <packs>"; the chip and the problem list say why it isn't published.

### US3: "N lang" counts languages (P2)

**Independent Test**: in the mock, Feed The Monster has English packs v1 and v2, and one pack each in Haitian Creole,
Hindi and Swahili; Content versions says "feed-the-monster · 4 lang".

**Acceptance Scenarios**:

1. **Given** an engine without a core level whose language packs include several versions of one language, **When**
   Content versions shows it, **Then** its count is the number of different languages ("4 lang"), not of versions.
2. **Given** a core (book) with packs in two languages, one of them in two versions, **When** its row shows, **Then**
   it says "core · 2 lang".

### US4: The slug's format is checked before the "permanent" confirmation (P1)

The API's rule for a content slug (`ContentSlug`): after trimming, lowercase letters, digits and hyphens, starting with
a letter or a digit, at most 64 characters.

**Independent Test**: on Upload content, type `Bad Slug!` as a new engine slug and press "Create engine slug": a
message says what a slug may hold, no confirmation opens and nothing is sent.

**Acceptance Scenarios**:

1. **Given** a new engine slug that breaks the rule (`Bad Slug!`, `-fox`, 65 characters), **When** "Create engine
   slug" is pressed, **Then** the error toast "An engine slug can have only lowercase letters, digits and hyphens, must
   start with a letter or digit, and can be at most 64 characters." shows, no confirmation opens and nothing is sent.
2. **Given** a new core slug that breaks the rule, with an engine picked, **When** "Create core slug" is pressed,
   **Then** the same message with "A core slug …" shows, no confirmation opens and nothing is sent.
3. **Given** a slug that keeps the rule (`word-garden`, `2nd-try`, 64 characters, or with spaces around it), **When**
   the button is pressed, **Then** the confirmation opens as before ("Reserve engine slug "<slug>"?", trimmed).
4. **Given** an empty field, **When** the button is pressed, **Then** the existing message shows ("Enter an engine
   slug", "Pick an engine and enter a core slug").

### US5: Every sidebar item has its icon (P3)

**Acceptance Scenarios**:

1. **Given** any role, **When** the sidebar shows, **Then** "UI text" has the text-fields icon and "Activity library"
   the puzzle-piece (extension) icon, and every item has an icon (none is a blank space).

### US6: Focus after deleting a language; Content versions' buttons name their game (P1)

**Acceptance Scenarios**:

1. **Given** an editor on Languages, **When** they delete a language and confirm, **Then** once the list has reloaded
   focus is on the status filter group (the page's rule for a row that leaves the list), not on the page.
2. **Given** the last language is deleted (the filter goes with the table), **When** the list has reloaded, **Then**
   focus is on "Add language".
3. **Given** an editor on Content versions, **When** a screen reader lists the buttons, **Then** each version's
   "Delete this version", "Add version notes" and "Edit version notes" button names the version and its game:
   "Delete this version, Engine runtime v2 of Feed The Monster"; for a book game, "Add version notes for Swahili v1 of
   The Fox (Word Garden)". No two versions' buttons share a name.
4. **Given** any role on Content versions, **When** a screen reader lists a language pack's preview button, **Then** it
   names the game too: "Preview English v1 of Feed The Monster" (several games have an "English v1").

### US7: Leftover wording (P3)

**Acceptance Scenarios**:

1. **Given** Upload content, **When** a language pack is uploaded with no language picked, **Then** the message reads
   "Pick a language (add new ones on the Languages page)"; the language-pack card says "Languages are managed on the
   Languages page — add a language there before uploading content for it.", linking "Languages page" to `/languages`.
2. **Given** a contributor (no Import button) and no English UI text, **When** UI text's Strings tab shows English,
   **Then** it reads "No UI text yet. An editor imports the parent app’s English file (en.json) to add its strings.";
   for another language, and on the Audit tab, "No English UI text yet. Once an editor imports the parent app’s English
   file, its strings can be translated here." Editors keep today's wording, which tells them to import.
3. **Given** an editor adds an English string, **When** it is saved and the dialog stays open on it, **Then** its
   title is "Edit the English string" and its key shows as text ("Key: <key>"), as when a string is edited. When it
   was saved with Enter from its Key field, which goes, focus moves to its text field.
4. **Given** a confirmation without a description (removing a library item's audio, a UI text recording or a media
   file; deleting a UI text string or translation), **When** it opens, **Then** a screen reader reads its title once:
   the dialog has no hidden copy of the title as its description.

### Edge Cases

- A slug with spaces around it is trimmed first, as the API does, and then checked; the confirmation names it trimmed.
- A language pack without a language code (not reachable from the API: every pack has one) counts under its shown
  name.
- An inventory item whose book has no title yet: its buttons name the book's slug, as the tree's heading does.
- A delete of a language that fails (the API refuses it) moves no focus: the row stays and the toast says why.

## Requirements

- **FR-001**: Hidden text is 1 px by 1 px, from one shared style (`VISUALLY_HIDDEN`, `src/shared/ui/visually-hidden.ts`)
  used by `VisuallyHidden`, a dialog's hidden description and Library's detail-panel status; the shared table's sideways
  scroll box is positioned, so hidden text inside it stays in it (US1).
- **FR-002**: An app row says "Goes live: <packs>" only when the app's state is on and it has packs (US2).
- **FR-003**: An engine's and a core's "<n> lang" count distinct languages (US3).
- **FR-004**: The engine and core reservation forms check the slug against the API's `ContentSlug` rule before the
  confirmation, with a message in the form's words (US4).
- **FR-005**: The sidebar gives UI text and Activity library their icons (US5).
- **FR-006**: Deleting a language puts focus where the page puts it for a row that leaves the list; the version
  buttons on Content versions name their game (US6).
- **FR-007**: The wording of US7.
- **FR-008**: The living documents say what the screens now do (UISPEC, DEVSPEC, TESTSPEC); `CHANGELOG.md` lists the
  fixes.

## Clarifications

### Answered from the issue, the living documents and the code

- Q: Where does Library's overflow come from? → Traced in a browser at a 1,024 px window: the only element past the
  edge is the detail panel's hidden status (`AssetDetail.tsx`, its own copy of the 100% style), 1,009 px wide from x
  313, which makes the page 1,322 px wide. At 1 px the page is 1,009 px wide. The dialog's and the confirmation's
  hidden descriptions had the same copy.
- Q: Is 1 px enough on Languages and Users? → No: the 1 px "Actions" header still sits past the edge (Languages 18 px,
  Users 2 px over), because the table's scroll box (`overflow-x: auto`) isn't positioned and an absolutely placed
  child escapes it. Positioning the box keeps it in. With both, Languages, Users, MCP & developer tools, UI text,
  Library and `/languages/en` don't scroll sideways; Home, Game library, Content versions, Upload content, Publish and
  Activity library didn't before.
- Q: Does the rule for "Goes live" read the app's state or whether it is visible? → Its state, as the issue's part
  says ("only on apps that are on"); see Decisions.
- Q: What does "N lang" count for a core? → The same: distinct languages of the core's packs (the core row said
  versions too).
- Q: Which slug rule? → The API's `ContentSlug` (`docs/openapi.yaml`; `engines.validation.ts`): trimmed, then
  `^[a-z0-9][a-z0-9-]*$`, at most 64 characters. The mock checks the same pattern (`SLUG_PATTERN`).
- Q: How is a bad slug shown? → As the form's other client checks are: an error toast, nothing sent. Showing a refusal
  on its field is #151's.
- Q: Which game title do the version buttons name? → The engine's title for an engine runtime and the engine's language
  packs; for a book's core pack and language packs, the book's title with the engine's in brackets, as the tree shows
  them (the book's slug when it has no title).
- Q: Where does focus go after a delete? → To the status filter group, the page's rule for a row that leaves the list
  (UISPEC S7, WCAG 2.4.3): the deleted row has left it.
- Q: Who is the UI text empty text for? → An editor sees the import route; a contributor, who has no Import button, is
  told an editor imports the file. The Audit tab's empty text follows the same rule.
- Q: Why did the audio removal's text show twice? → The confirmation gives its title again as a hidden description
  when it has none (`confirm-dialog.tsx`), so the dialog's name and description are the same sentence.

### Decisions

- "Goes live": shown on every app that is on, including one that is on but not published because of a problem; its
  chip ("Not published") and problem list say why (US2.3). An app that is off or removed has no "Goes live".
- A confirmation without a description: the shared confirm dialog has a description only when it is given one; it
  no longer repeats its title as a hidden description. This holds for every confirmation without one (removing a
  library item's audio, a UI text recording or a media file; deleting a UI text string or translation) (US7.4).
- The Add string dialog, once its string is saved, is that string's edit dialog: title "Edit the English string", the
  key shown as text, no Key field (US7.3). When that first save took focus away (saved with Enter from the Key
  field), focus moves to the string's text field ("English").
- Focus after deleting the last language, when the status filter goes with the table: "Add language" (US6.2).
- Hidden text: one shared style, 1 px by 1 px, in every place that hides text (`VisuallyHidden`, a dialog's hidden
  description, Library's detail-panel status); the shared table's sideways scroll box is positioned (US1).
- Wording: the version buttons name "<label> v<n> of <game>", a book game as "<book> (<engine>)" (US6.3, US6.4); the
  slug message names the rule in the form's words (US4); a contributor's UI text empty text says an editor imports
  the file (US7.2); the upload page calls Languages a page (US7.1).

### Analyze

- Coverage: FR-001 → T001; FR-002 → T002; FR-003 → T003; FR-004 → T004; FR-005 → T005; FR-006 → T006; FR-007 → T007;
  FR-008 → T008 to T011. Every acceptance scenario has a task and a spec file (tasks.md), except US1.3 (no sideways
  scroll at 1,024 px), which needs a real browser's layout: it is checked by hand and recorded in `test-plan.md`.
- Contradictions with the living documents, changed by the document tasks: UISPEC 3.2 (the two icons were "none"),
  S7 (focus after a change; a delete now moves it too), S9 (the "Goes live" line), S20 (the count and the buttons'
  names), S26 (the slug check, "Languages tab"), S31 (the empty texts), S33 (the title once saved), 7.3 (a
  confirmation's description), 7.5 (S7's focus); DEVSPEC 12.1, 12.4, 13.1, 16, 17 and 29; TESTSPEC's per-section
  counts and checks. PRD unchanged: no requirement changes.
- No product decision is made here beyond the Decisions above.
