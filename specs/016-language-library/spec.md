# Feature Specification: Language library (per-language asset repository, front end)

**Feature Branch**: `016-language-library` (from `015-ux-visual-design`, not `main`)

**Created**: 2026-11-06

**Status**: Draft

**Jira**: [CLT-121](https://curiouslearning.atlassian.net/browse/CLT-121) (front-end part of "[CMS] F2 · Per-language
asset repository (language library)")

**Input**: CLT-121, the "Language library" screen of the mockup (`AssetRepo.dc.html`, a visual reference only) and the
backend contract `cl-cms-express-api/specs/019-language-library/contracts/language-library-contract.md`. This builds on
the shared components and navigation groups specified (not yet implemented) in
[015-ux-visual-design](../015-ux-visual-design/spec.md); their public API is taken as given.

## Scope

In this repository, front end only:

- A **Language library** page at `/library`: one place to browse, filter, inspect and (for editors) manage a language's
  letters and sounds, phonemes, syllables, words and sentences, each with its audio and where it is used.
- It **replaces** the separate Graphemes and Words pages. Their routes redirect into the library; their forms and
  audio/sounds editors are reused inside it.
- New client code for the contract: library read, snapshots, syllables, sentences, and the new word fields (`gloss`,
  `tags`), in `CmsApi`, `types.ts`, the HTTP client (`src/shared/api/http/`) and the mock (`src/shared/api/mock/`). The
  mock implements the full contract so the page is built and tested before the backend ships.

Out of scope (each with its reason):

- **UI text tab**: CLT-124.
- **Review state** (filter, columns, history, "Assign for review"), **audio versions** and the **waveform**: CLT-126 and
  CLT-123. The panel is built so those sections can be added later; no placeholders are rendered.
- **"Run AI check"** and the mockup's **MCP line**: not part of this ticket.
- **Global search, Recording worklist, Home**: not in scope (015 and later tickets).
- **Tag filter and sort control**: the contract supports `tag` and `sort`; the mockup has neither (research R9).
- **Syllable composition (segments)**: the revised contract drops it until asked; a syllable is text plus audio.
- **Any API change**: none needed after the contract revision (`research.md` R10).

## Ticket requirements mapping

| Requirement | Where |
| --- | --- |
| One screen for a language's assets, by type, with counts | FR-001 to FR-006, US1 |
| Filter by audio state, by app, by text; paging | FR-007 to FR-011, US2 |
| Asset detail with audio and "used by" | FR-014 to FR-020, US3 |
| Add or upload, edit, replace or remove audio, delete (editors) | FR-021 to FR-029, US4 |
| Snapshot of a language's library | FR-030 to FR-032, US5 |
| Old Graphemes and Words pages replaced, nothing lost | FR-033 to FR-036, US6 |
| Roles, accessibility, performance | FR-037 to FR-044, SC-001 to SC-006 |

## Clarifications

### Session 2026-11-06

Decided by the orchestrator's brief (F1 to F8) and by the spec author where the brief was silent (D1 to D8). The human
confirms them at review; the report lists the open ones with a recommendation.

- F1: A `src/features/library/` page at `/library`, lazy-loaded (`sectionLoaders.ts`, `lazyPages.ts`). Nav item
  "Library" in the Language library group. It REPLACES Graphemes and Words: their routes redirect to
  `/library?tab=letters` and `/library?tab=words`; their forms and dialogs are reused, not rewritten. Old nav items are
  removed.
- F2: Tabs, with counts from the summary endpoint and the tab in the URL: Letters & sounds (grapheme), Phonemes,
  Syllables, Words, Sentences. No UI text tab (CLT-124).
- F3: Header: the language picker in the `PageHeader` eyebrow (the current-language feature), title "Language
  library", the mockup description minus the MCP line (D1). Actions: "Add or upload" (primary, editors, opens a create
  dialog for the current tab's type with an optional audio file) and "Take snapshot" (secondary, editors, calls
  `POST` snapshots and shows the id). No "Run AI check".
- F4: FilterBar: audio state (any, missing, linked); used by (any, one entry per app, not used yet; options from the
  apps list); a text search box; the summary "Showing X of N · snapshot `<id>`" (the id in mono) or "no snapshot yet".
  Filters live in the URL query; paging is server-side. No review-state filter (CLT-126).
- F5: The table, in a compact `SectionCard`: the item (text in bold, "gloss · /pronunciation/" under it where present, from the summary's `pronunciation`),
  Audio (play button when linked plus an audio-state `StatusChip`, amber when Missing), Used by ("2 apps" or "Not used
  yet"). No review columns. Rows are keyboard-selectable; the selected row uses the `selectedRow` token; the selection
  is in the URL (`?asset=<id>`).
- F6: Detail panel (`ListDetailLayout` aside): type and key in mono; the large text, the gloss and the segments/IPA; an
  audio player (play/pause and duration, native `<audio>`, no waveform); "Used by" (app, content with `langCode`,
  references, or "Not used yet"); for graphemes, their sounds; editor actions: Edit, "Replace audio" / "Upload audio"
  (`PUT …/audio`), "Remove audio", Delete (handling 409 `REFERENCED`). Review history, audio versions and "Assign for
  review" are out of scope (CLT-126, CLT-123); the panel is composed of independent sections so they can be added.
- F7: Contributors see the library read-only (no write actions), matching the backend's 403 for contributors.
- F8: Accessibility beyond the constitution: the WAI-ARIA tabs pattern (MUI `Tabs`), play buttons with the item text in
  their accessible names, a polite live region for "Showing X of N", and a jest-axe test per tab.
- D1: The header description is trimmed to what exists: "Everything specific to one language, independent of any game:
  letters, sounds, phonemes, syllables, words and sentences, each with its audio and where it is used." The mockup text
  also names UI text, versions and review state, which are out of scope (open question Q1).
- D2: "Showing X of N": X is the number of rows on the current page, N the number of items matching the filters (the
  response's `total`). Paging controls (Previous, Next, "Page p of q") sit under the table (page size 50, the
  contract's default).
- D3: `/graphemes/new` and `/words/new` redirect to the tab (the "Add or upload" button opens the dialog);
  `/graphemes/:id` and `/words/:id` redirect to `/library?tab=…&asset=<id>`.
- D4: Rows for letters and phonemes have no play button: the contract gives them no single audio (it lives on their
  sounds). The chip reads "Audio linked" / "Audio missing"; for a grapheme the sounds count ("3 of 4 sounds") is in the
  panel. Sounds play in the panel.
- D5: "Add or upload" offers the optional audio file for words, syllables and sentences only (letters and phonemes have
  their audio on sounds, added afterwards in Edit).
- D6: Search is debounced (300 ms) and limited to 100 characters (the contract's maximum).
- D7: Snapshot result: the API's `unchanged` flag decides the message: `false` shows "Snapshot `<id>` created", `true`
  shows "No changes since `<id>`" (research R5).
- D9: Labels (015 research R9, FR-027): the sidebar item is "Library", the breadcrumb is "Language library / Library"
  (group / item), the page `h1` is "Language library", the tabs are the mockup's. "Library" differs from "Language
  library" on purpose (the nav item sits inside the group of that name); this is the one explicit exception to 015's
  "nav, breadcrumb and `h1` agree" rule, and the 015 `navLabels` spec is amended in T019 to name it.
- D10: Audio plays with `<audio src={audioUrl}>`: the test environment serves the app and API on one host, so the session
  cookie is sent. No blob or credentialed-fetch workaround. The HTTP client makes `audioUrl` absolute against the API
  base.
- D11: A `usedBy` app id the API rejects (400, for example an app deleted behind a shared link) shows the error with a
  "Clear filters" button.
- D8: Words can have a gloss and tags (contract §6): the word form gains both; tags are edited as a comma-separated
  list and shown as chips in the panel. There is no tag filter (open question Q4).

## User Scenarios & Testing

### User Story 1 - Browse a language's library by type (Priority: P1)

An editor or contributor opens "Library", picks a language and sees tabs for Letters & sounds, Phonemes, Syllables,
Words and Sentences, each with its count. Choosing a tab lists that type's items in a table; the tab, filters, page and
selected item are in the URL so a link reopens the same view.

**Why this priority**: it is the screen; every other story hangs from it.

**Independent Test**: `LibraryPage.spec.tsx` against the mock API (full fixtures): counts, tab switching with the
keyboard, URL round-trip, loading, empty and error states, plus a jest-axe check per tab.

**Acceptance Scenarios**:

1. **Given** Swahili has 30 letters, 28 phonemes, 0 syllables, 512 words and 12 sentences, **When** I open `/library`,
   **Then** a tab list named "Asset types" shows "Letters & sounds 30", "Phonemes 28", "Syllables 0", "Words 512",
   "Sentences 12", the first tab is selected and its items are listed.
2. **Given** the tab list, **When** I press the arrow keys, **Then** focus and selection move between tabs (WAI-ARIA
   tabs: one tab stop, Home and End work, the panel is labelled by its tab) and the URL's `tab` changes.
3. **Given** `/library?tab=words&audio=missing&usedBy=none&q=kit&page=2&asset=<id>`, **When** it loads, **Then** the
   Words tab is selected with those filters, page 2 of the results and that item selected in the table and the panel.
4. **Given** an unknown `tab`, `audio` or `usedBy` value in the URL, **When** it loads, **Then** the defaults apply
   (first tab, any, any) without an error.
5. **Given** a tab with no items for the language, **When** it renders, **Then** it says so ("No words in Swahili
   yet", plus "Add or upload to create one" for editors) instead of an empty table.
6. **Given** the summary or the list fails to load, **When** it renders, **Then** the failing part shows its error with
   a Retry; the rest of the page stays usable (tabs without counts when only the summary failed).
7. **Given** I choose another language in the picker, **When** the library reloads, **Then** counts and list are the new
   language's, the page returns to 1 and no item is selected.

---

### User Story 2 - Filter and search (Priority: P1)

Above the table, a filter bar narrows the list by audio state, by app and by text, and says how many items match.

**Independent Test**: `AssetFilterBar.spec.tsx` and `LibraryPage.spec.tsx` (requests made, URL written, live region).

**Acceptance Scenarios**:

1. **Given** the filter bar, **When** I choose "Audio missing", **Then** only items without audio are listed, the URL
   has `audio=missing`, the page returns to 1.
2. **Given** the apps list, **When** I open "Used by", **Then** the options are "Used by any app", one per app, and
   "Not used yet" (`usedBy=<app id>` or `none`); **Given** a `usedBy` id the API rejects with 400, **Then** the message
   is shown with "Clear filters".
3. **Given** I type in the search box, **When** I pause for 300 ms, **Then** the list shows items whose text contains
   it (case-insensitive) and the URL has `q`; the box accepts at most 100 characters.
4. **Given** the list loads, **When** the results change, **Then** a polite live region announces "Showing 8 of 742"
   once per result set (not per keystroke), and the bar shows "snapshot `sw-2026-10-30.1`" in mono, or "no snapshot
   yet".
5. **Given** more than 50 matches, **When** I use Next and Previous, **Then** the next page loads, focus stays on the
   control, and "Page 2 of 15" is shown; the controls are disabled at the ends.
6. **Given** filters that match nothing, **When** the list returns empty, **Then** the table is replaced by "No items
   match these filters" with a "Clear filters" button.

---

### User Story 3 - Inspect an asset and play its audio (Priority: P1)

Selecting a row opens its detail beside the list (below it on narrow screens): what it is, how it is written, how it
sounds and where it is used.

**Independent Test**: `AssetDetail.spec.tsx` (one case per type) with jest-axe, `AssetAudio.spec.tsx`.

**Acceptance Scenarios**:

1. **Given** a word row, **When** I select it (click, or Enter or Space on its button), **Then** `?asset=` is set, the
   row is highlighted and has `aria-current="true"`, and an `aside` named "Asset detail" shows "Word ·
   `sw.word.kitabu`" (key in mono), the text large, "“book” · /k i t a b u/", the player and "Used by".
2. **Given** an item with audio, **When** I press the row's play button (name "Play kitabu"), **Then** it plays and
   the button becomes "Pause kitabu"; starting another stops the first; **Given** a file that can't be played, **Then**
   an error is shown next to the control and nothing else breaks.
3. **Given** the panel's player, **When** the audio metadata loads, **Then** a play or pause button (name "Play audio
   of kitabu") and the duration ("0.8 s", mono) are shown; with no audio it says "No audio yet".
4. **Given** a grapheme, **When** I select it, **Then** the panel lists its sounds (phoneme label and IPA, audio state,
   a play button each); **Given** a phoneme, **Then** it lists the sounds that use it (grapheme text and audio state).
5. **Given** an asset used by two apps, **When** its panel loads, **Then** "Used by" lists each app, its contents
   with their `langCode` (a link to the content) and its references (paths); **Given** none, **Then** "Not used yet".
6. **Given** a selected id that no longer exists (404), **When** the panel loads, **Then** it says "This item no longer
   exists" with a button that clears the selection.
7. **Given** a contributor, **When** the panel renders, **Then** it has no Edit, upload, remove or Delete controls.

---

### User Story 4 - Add, edit, replace audio and delete (Priority: P2)

An editor (admin or user) adds an item of the current tab's type (with optional audio), edits it, replaces or removes
its audio, or deletes it.

**Independent Test**: `AddAssetDialog.spec.tsx`, `EditAssetDialog.spec.tsx`, `AssetActions.spec.tsx` (mock API),
jest-axe on each dialog; the reused forms keep their own specs.

**Acceptance Scenarios**:

1. **Given** the Words tab, **When** I choose "Add or upload", **Then** a dialog titled "Add a word" opens with the word
   form (text, gloss, tags, segments) and an optional audio file; saving creates it, uploads the audio when chosen,
   closes the dialog, reloads counts and list and selects the new item.
2. **Given** the audio upload fails after the item was created, **When** the dialog reports it, **Then** it says the
   word was created and the audio was not saved, and the new item is selected so audio can be added from the panel.
3. **Given** the Letters & sounds tab, **When** I choose "Add or upload", **Then** the grapheme form opens (text, notes);
   the Phonemes tab opens a phoneme form (label, IPA); Syllables and Sentences open their forms (text, and gloss for
   sentences). Letters and phonemes offer no audio file (D5).
4. **Given** a selected item, **When** I choose Edit, **Then** a dialog with that type's form opens (for a letter also
   its image and sounds with audio, as the former Graphemes page had); saving updates the row and the panel.
5. **Given** a word, syllable or sentence, **When** I choose "Upload audio" (or "Replace audio" when it has some) and
   pick a file, **Then** the file is checked (type, 5 MB), uploaded with `PUT …/audio`, and the player and row update;
   **When** I choose "Remove audio" and confirm, **Then** it is removed and the player shows "No audio yet".
6. **Given** an item that no content uses, **When** I choose Delete and confirm, **Then** it is deleted, the selection
   clears, focus moves to the table, and counts and list reload.
7. **Given** an item a content references, **When** I confirm Delete, **Then** the 409 `REFERENCED` answer shows "…is
   used by N contents and can't be deleted while they reference it" with a "Show where" button that moves focus to
   "Used by"; nothing is deleted.
8. **Given** any failure (validation 400, duplicate text 409, 413, 415, network), **When** it happens, **Then** the
   server's message is shown in the dialog or panel, the values typed stay, and nothing else changes.
9. **Given** a contributor, **When** the library renders, **Then** "Add or upload", "Take snapshot", Edit, the audio
   controls and Delete are absent, with a note "Contributors have read-only access to the library."

---

### User Story 5 - Take a snapshot (Priority: P2)

An editor records the language's library as it is now, and sees the snapshot's id.

**Independent Test**: `SnapshotAction.spec.tsx` (mock API).

**Acceptance Scenarios**:

1. **Given** a changed library, **When** I choose "Take snapshot", **Then** the button is busy and disabled while the
   request runs, then a status message says "Snapshot `sw-2026-11-06.2` created", and the filter bar shows that id.
2. **Given** nothing changed since the latest snapshot (the answer has `unchanged: true`), **When** I choose it, **Then** the message says "No changes
   since `sw-2026-11-06.1`" and the id is unchanged.
3. **Given** the request fails (403, 400, network), **When** it ends, **Then** the error is shown and the id is unchanged.

---

### User Story 6 - The old Graphemes and Words pages lead into the library (Priority: P2)

Existing links and habits keep working, and the navigation points to the one place.

**Independent Test**: `routes.spec.tsx`, `permissions.spec.ts`, `SideNav.spec.tsx`.

**Acceptance Scenarios**:

1. **Given** the sidebar, **When** it renders for any role, **Then** the "Language library" group holds "Languages" and
   "Library"; there are no "Letters & sounds" or "Words" items (015's labels for the former pages); "Library" is current on `/library`.
2. **Given** `/graphemes` or `/graphemes/new`, **Then** I land on `/library?tab=letters`; `/words` or `/words/new`, on
   `/library?tab=words`; `/graphemes/<id>` on `/library?tab=letters&asset=<id>`; `/words/<id>` on
   `/library?tab=words&asset=<id>`. The old URL is replaced in history (Back does not loop).
3. **Given** the former pages' abilities (create, edit text and notes, image, sounds with audio, segments, word audio,
   usages, delete with the referenced notice), **When** I use the library, **Then** each is available there (traceability
   in `test-plan.md`).

### Edge Cases

- A language with no languages configured at all: the page shows the current-language "No languages yet" message and no
  tabs.
- Before the backend ships its usage and snapshot tasks: `usedBy` is `[]` ("Not used yet" everywhere), `latestSnapshotId`
  is null ("no snapshot yet"); nothing fails.
- An item edited by someone else between the list and the panel: the panel shows the detail's data; the row refreshes on
  the next list load.
- Two rapid tab changes or filter edits: only the latest response is shown (`useAsync` ignores stale answers).
- A very long text or gloss wraps inside its cell and the panel; the table scrolls inside its card at 320 px.
- Audio that fails to decode or returns 404: the row's play button reports "Couldn't play the audio" in a polite status;
  no crash.
- The selected item is filtered out of the list: the panel stays open for it (the selection is independent of the
  filters) until it is cleared or another tab is chosen.
- Deleting the last item of a page beyond page 1: the page falls back to the last page that has items.
- The Delete of a phoneme used by a sound answers a plain 409 `CONFLICT`: its message is shown as any failure.
- A snapshot that takes seconds on a large language: the button stays busy; the rest of the page is usable.
- A non-editor opens a link with `?asset=`: read-only panel.

## Requirements

### Functional Requirements

**Page and tabs**

- **FR-001**: `/library` MUST be a signed-in, lazily loaded page inside the shell (`LibraryPage`), with
  `PageHeader` eyebrow = the language picker (`LanguageSelector`), title "Language library" (the page's only `h1`) and
  the description in D1. It MUST need a chosen language (`RequireLanguage`).
- **FR-002**: The tabs MUST be, in order, "Letters & sounds" (`grapheme`), "Phonemes" (`phoneme`), "Syllables"
  (`syllable`), "Words" (`word`), "Sentences" (`sentence`), as an MUI `Tabs` list named "Asset types" following the
  WAI-ARIA tabs pattern; the panel MUST be labelled by its tab. There MUST be no UI text tab.
- **FR-003**: Each tab MUST show its count from `GET /api/library/summary?language=` (`counts[type].total`), loaded once
  per language and reloaded after any create, delete or snapshot.
- **FR-004**: The URL MUST hold the view: `tab` (`letters|phonemes|syllables|words|sentences`), `audio`
  (`missing|linked`; absent = any), `usedBy` (`none` or an app id; absent = any), `q`, `page` (1-based) and `asset`.
  Unknown values MUST fall back to the default; changing the tab MUST clear `audio`, `usedBy`, `q`, `page` and `asset`.
  Changes MUST replace the history entry for `q` and `page`, and push one for the tab and the selection.
- **FR-005**: Changing the current language MUST clear `page` and `asset` and reload.
- **FR-006**: The page MUST show loading, empty and error states (with Retry) for the summary and for the list
  independently.

**Filtering, list and paging**

- **FR-007**: The `FilterBar` MUST offer an audio select (any, missing, linked), a "Used by" select (any, one option per
  app from `apps.list()`, not used yet) and a search box (max 100 characters, 300 ms debounce), each with a visible
  label or accessible name.
- **FR-008**: The list MUST be `GET /api/library/assets` with `language`, `type`, `q`, `audio`, `usedBy`, `limit=50`
  and `offset`; paging is server-side. Any filter change MUST return to page 1.
- **FR-009**: The bar's summary MUST read "Showing X of N" (X rows on this page, N matches) followed by "· snapshot
  `<latestSnapshotId>`" (id in mono) or "· no snapshot yet", inside a polite live region that announces once per
  result set.
- **FR-010**: The table MUST be in a compact `SectionCard` with columns: the type's name ("Letter", "Phoneme",
  "Syllable", "Word", "Sentence"), Audio, Used by. The first cell MUST show the text in bold and, under it, "gloss ·
  /pronunciation/" only where the data has them (the summary's `pronunciation`, for example "k i t a b u"). There MUST be no review columns.
- **FR-011**: The Audio cell MUST show a play button (words, syllables, sentences with audio) with the item's text in its
  accessible name ("Play kitabu" / "Pause kitabu"), and a `StatusChip` labelled "Audio linked" (green) or "Audio missing"
  (amber). The Used by cell MUST read "N apps" (singular "1 app") or "Not used yet".
- **FR-012**: Each row MUST be selectable by mouse and keyboard through a button in its first cell that sets `asset`;
  the selected row MUST use the theme's `selectedRow` colour and `aria-current="true"` on that button. Only one audio
  plays at a time.
- **FR-013**: Pagination MUST offer Previous, Next and "Page p of q" (labelled), disabled at the ends; the list
  keeps its previous rows visible while the next page loads.

**Detail panel**

- **FR-014**: A `ListDetailLayout` aside named "Asset detail" MUST show the selected asset from
  `GET /api/library/assets/{id}`; with nothing selected it MUST show "Select an item to see its details."
- **FR-015**: The panel header MUST show "`<Type>` · `<key>`" (key in the mono variant), the text large, the gloss in
  quotes and the pronunciation ("/k i t a b u/", the summary's `pronunciation`: a word's segments' IPA or label; a phoneme's IPA) where present,
  and a words' tags as chips.
- **FR-016**: The panel MUST show an audio section for words, syllables and sentences: a native `<audio>` driven by a
  play/pause button (name "Play audio of `<text>`") with the duration in mono once its metadata loads, or "No audio yet".
  The audio URL is the asset's `audioUrl`, loaded with the session.
- **FR-017**: For a grapheme the panel MUST list its sounds (phoneme label and IPA, whether it has audio, a play button
  each) and the "n of m sounds have audio" count; for a phoneme, the sounds that use it.
- **FR-018**: The "Used by" section MUST list, per app, its contents (name, `langCode`, a link to the content, whether
  active) and their references (path), or "Not used yet".
- **FR-019**: A 404 for the selected id MUST show "This item no longer exists" with a button that clears the selection;
  other failures show the message with Retry.
- **FR-020**: The panel MUST be a column of independent sections (header, audio, sounds or segments, used by, actions)
  so later features add sections without changing the others.

**Editing (admin and user roles)**

- **FR-021**: "Add or upload" MUST open a dialog for the current tab's type: the existing grapheme form (letters), a
  phoneme form (label, optional IPA), a syllable form (text), the existing word form with gloss and tags, a sentence
  form (text, optional gloss). Words, syllables and sentences also take an optional audio file, checked like every other
  audio upload (type, 5 MB).
- **FR-022**: After a successful create the dialog MUST close, counts and list reload and the new item is selected; if
  the audio upload then fails, the item stays created and the failure is shown (US4 scenario 2).
- **FR-023**: Edit MUST open the type's form in a dialog (for a letter: text, notes, image and the sounds section with
  audio, as the former page); changes update the row and the panel without a full reload of other state.
- **FR-024**: "Upload audio" / "Replace audio" MUST call `PUT /api/{words|syllables|sentences}/{id}/audio` (multipart
  `file`) and "Remove audio" `DELETE …/audio` after a confirmation, for those three types; letters and phonemes manage
  audio per sound in Edit.
- **FR-025**: Delete MUST ask for confirmation and call the type's delete; a 409 `REFERENCED` MUST show the count and
  "Show where" (focus to "Used by"); other failures show their message; on success the selection clears and focus moves
  to the table.
- **FR-026**: Every failure (400, 409, 413, 415, 5xx, network) MUST show the server's message next to the control that
  caused it and keep what the person typed.
- **FR-027**: Every write control MUST be absent for contributors, who see "Contributors have read-only access to the
  library."
- **FR-028**: One action at a time per control: a busy control is `aria-disabled` and ignores repeat activation.
- **FR-029**: Word `gloss` (max 500) and `tags` (max 20, each 1 to 40 characters, no duplicates) MUST be editable in the
  word form; the client trims them and sends `""` to clear a gloss.

**Snapshots**

- **FR-030**: "Take snapshot" (editors) MUST call `POST /api/library/snapshots` with the current language and show the
  result in a polite status from the answer's `unchanged` flag: created (a new id) or unchanged (the latest id).
- **FR-031**: While it runs the button MUST be busy and the page usable; on success the summary reloads and the
  filter bar shows the id.
- **FR-032**: A failure MUST show its message; the shown id is unchanged.

**Replacing the old pages**

- **FR-033**: The navigation MUST replace "Letters & sounds" (formerly "Graphemes") and "Words" by one "Library" item
  (`/library`) in the Language library group, for every role; the breadcrumb is "Language library / Library" and the
  page `h1` "Language library" (D9).
- **FR-034**: `/graphemes`, `/graphemes/new`, `/graphemes/:id`, `/words`, `/words/new` and `/words/:id` MUST redirect as
  in US6 scenario 2, replacing the history entry.
- **FR-035**: The former list and detail pages and their specs MUST be removed; the forms and sections they hosted MUST
  keep working inside the library, their behaviours covered by specs that moved with them.
- **FR-036**: The `/library` chunk MUST stay lazy (nothing in the entry chunk), with a loading state and the section
  error boundary like every other section, and MUST be prefetched like the others.

**API client**

- **FR-037**: `CmsApi` MUST gain `library` (summary, assets, asset, usages, createSnapshot, latestSnapshot, snapshot,
  snapshots), `syllables` and `sentences` (list, get, create, update, remove, usages, uploadAudio, removeAudio, audioUrl)
  exactly as the contract; `Word` gains `gloss` and `tags`; `WordInput` and `WordPatch` accept them.
- **FR-038**: The HTTP client (`src/shared/api/http/`) MUST decode every contract response strictly except that the
  additive word fields default (`gloss` null, `tags` `[]`) when absent, so the app works against a backend that
  predates them. `audioUrl` paths MUST be returned as absolute URLs for the configured API origin.
- **FR-039**: The mock (`src/shared/api/mock/`) MUST implement the full contract over fixtures (registry derived from
  the existing mock data plus syllables, sentences, word glosses and tags, usages and snapshots), including its
  validation, 404, 409 and 403 behaviour, so every scenario above runs without a server.

**Quality**

- **FR-040**: Every route, tab and dialog MUST pass jest-axe with zero violations (one test per tab, one per dialog).
- **FR-041**: The tabs, selection, filters, paging, dialogs and audio controls MUST be fully keyboard-operable with a
  visible focus ring; colour is never the only carrier of state (chips carry text; the selected row also has
  `aria-current`).
- **FR-042**: The page MUST work at 320 px width without sideways page scroll and at 200% zoom.
- **FR-043**: Types stay strict (no `any`, unions handled exhaustively), no new runtime dependency, and
  `npm run verify` passes at every commit, including the start-up budget.
- **FR-044**: The one exception to 015's FR-027 is `/library`: nav item "Library", breadcrumb "Language library / Library",
  `h1` "Language library" (D9); every other section keeps nav, crumb and `h1` equal.

### Key Entities

- **Asset**: a row of the library registry: id, stable key, type, language, text, gloss, tags, audio state and URL,
  apps using it, timestamps.
- **Asset detail**: an asset plus its type-specific part (grapheme sounds, phoneme sounds, word segments) and
  where it is used (apps, contents, references).
- **Snapshot**: an immutable, numbered record of a language's library at a point in time (id `<lang>-<date>.<n>`).
- **Syllable**, **Sentence**: new content types with their own CRUD and audio.

## Success Criteria

- **SC-001**: An editor finds a given word (type in the search box) and hears it in at most four interactions from
  opening Library.
- **SC-002**: Every capability of the former Graphemes and Words pages is reachable in the library (checked one by one
  in `test-plan.md`), and no existing link breaks (redirects).
- **SC-003**: A library page of 50 rows renders and responds to a tab or filter change without a full-page loading
  state (the table keeps its rows while loading).
- **SC-004**: Zero jest-axe violations on the page for every tab and on every dialog; a keyboard-only pass completes the
  scenarios of US1 to US5.
- **SC-005**: The start-up JS stays within the 150 kB gzip budget; the library code is in its own lazy chunk.
- **SC-006**: Against the mock, every acceptance scenario passes; against the real API (when it ships) the same client
  specs pass with the contract fixtures (`src/test/contractFixtures.ts`).

## Assumptions

- 015's shared components, `mono` variant, `selectedRow` token and navigation groups exist when this is implemented
  (this branch is cut from 015; a PR cannot merge before 015).
- The backend contract is as in `language-library-contract.md` at its revision `517948f` (`pronunciation`, `unchanged`,
  transactional writes, no syllable segments); remaining notes are in `research.md` R10.
- App and API share a host in the test environment (D10).
- Contributors were read-only on the former Graphemes and Words pages too, so F7 loses no behaviour.
