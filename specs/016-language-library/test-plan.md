# Test Plan: Language library (front end)

**Feature**: `specs/016-language-library/` | **Branch**: `016-language-library` | **Date**: 2026-11-06
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Jira**: [CLT-121](https://curiouslearning.atlassian.net/browse/CLT-121)
**Status**: Ready for sign-off (automated); the manual checks in section 5 are still to be done, and the page has not
yet run against the real API (the backend, `cl-cms-express-api` spec 019, ships separately)

## 1. Scope

### In scope

- US1 to US6 of `spec.md` and FR-001 to FR-044: the `/library` page (tabs, filters, table, detail panel), add, edit,
  audio, delete and snapshot (editors), the redirects and navigation that replace the Graphemes and Words pages.
- The API client for the contract: `library`, `syllables`, `sentences`, word `gloss` and `tags`, in the interface, the HTTP
  client and the mock.

### Out of scope

- Review state, audio versions, the waveform, "Run AI check", the MCP line, the UI-text tab (CLT-123, CLT-124, CLT-126).
- A tag filter and sort control (contract has them, the UI does not offer them; research R9).
- Pixel layout, media queries and real audio decoding: jsdom does neither (section 5).
- A real backend: the mock implements the contract; contract-shaped fixtures guard the HTTP client.

## 2. Test Approach

| Level                | Tooling                                   | Location                                                                 |
| -------------------- | ----------------------------------------- | ------------------------------------------------------------------------ |
| Page and components  | Jest + RTL + user-event, mock API          | `src/features/library/components/*.spec.tsx`                             |
| View model           | Jest (pure functions)                      | `src/features/library/model/*.spec.ts`                                   |
| API client           | Jest, fake `fetch` with contract bodies    | `src/shared/api/http/{library,libraryDto,syllables,sentences,words,dto,createHttpApi}.spec.ts` |
| Mock API             | Jest                                       | `src/shared/api/mock/{library,phrases,lexicon}.spec.ts`                  |
| Routes and navigation | Jest, the whole app                       | `src/app/pages/LibraryRedirect.spec.tsx`, `navLabels.spec.tsx`, `layout/*.spec.*`, `permissions.spec.ts` |
| Accessibility        | `jest-axe` (zero violations)               | `src/app/a11y.spec.tsx` (library block), each component spec; keyboard-only walk in `LibraryPage.keyboard.spec.tsx` |
| Static analysis      | `tsc -b` (strict), oxlint                  | `npm run typecheck`, `npm run lint`                                      |
| Build and size       | Vite build, chunk graph, 150 kB gate       | `npm run build`, `npm run size`                                          |
| Manual / exploratory | Browser + assistive tech (section 5)       | n/a                                                                      |

**Environments**: Node 22.23.3 (Docker `node:22.23.3-bookworm-slim`), jsdom (automated); desktop and phone browsers (manual).

## 3. Traceability Matrix

Spec files are in `src/features/library/components/` unless a path is given. `LP` = `LibraryPage.spec.tsx`.

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1.1 | Tabs "Asset types" with counts; first tab selected, items listed | `LP` → "shows the heading and a tab list named "Asset types" with each count…", "lists a tab's items with the type's column…" | `LibraryPage.tsx`, `AssetTable.tsx` | Pass |
| US1.2 | Arrow keys, Home, End move focus and selection; panel labelled by its tab; URL `tab` changes | `LP` → "moves focus and selection with the arrow keys, Home and End…", "has a tab panel labelled by the selected tab" | `LibraryPage.tsx` | Pass |
| US1.3 | A full URL restores tab, filters, page and selection | `LP` → "selects the tab named in the URL and keeps the rest of the view in it", "highlights the selected row from the URL"; `model/libraryParams.spec.ts` | `libraryParams.ts` | Pass |
| US1.4 | Unknown `tab`, `audio`, `usedBy` fall back to the defaults | `LP` → "uses the defaults for unknown values in the URL…"; `libraryParams.spec.ts` → "falls back to the defaults for unknown values" | `libraryParams.ts` | Pass |
| US1.5 | Empty tab says so, with the editor hint | `LP` → "says there are none for a language without items, with a hint for editors only" | `AssetTable.tsx` | Pass |
| US1.6 | Summary or list failure: its own error with Retry, the rest usable | `LP` → "shows tabs without counts and a Retry when the summary fails…", "shows the list's error with Try again…" | `LibraryPage.tsx`, `AssetTable.tsx` | Pass |
| US1.7 | Another language: new counts and list, page 1, nothing selected | `LP` → "reloads the counts for another language, back to page 1 with nothing selected" | `LibraryPage.tsx` | Pass |
| US2.1 | "Audio missing" filters, URL `audio=missing`, page 1 | `LP` → "chooses "Audio missing": the request and the URL carry it and the page returns to 1"; `AssetFilterBar.spec.tsx` | `AssetFilterBar.tsx` | Pass |
| US2.2 | "Used by" options from the apps list; a 400 shows its message with Clear filters | `LP` → "offers the apps in "Used by"…", "shows a usedBy the API refuses (400)…"; `AssetFilterBar.spec.tsx` | `AssetFilterBar.tsx` | Pass |
| US2.3 | Search after 300 ms, case-insensitive, max 100 characters | `AssetFilterBar.spec.tsx` → "reports the search once typing pauses for 300 ms…", "is a group named "Filter"…" (maxlength); `LP` → "searches 300 ms after typing stops…"; `mock/library.spec.ts` → "filters by q" | `AssetFilterBar.tsx` | Pass |
| US2.4 | Polite "Showing X of N", once per result set; snapshot id in mono or "no snapshot yet" | `AssetFilterBar.spec.tsx` → "says "Showing X of N · snapshot <id>"…", "says "no snapshot yet"…"; `LP` → "announces once per result set…", "shows the latest snapshot id in mono…" | `AssetFilterBar.tsx` | Pass |
| US2.5 | Previous/Next, "Page p of q", focus stays, disabled at the ends | `LP` → "pages with Previous and Next…", "keeps the previous rows on screen, marked busy…" | `AssetTable.tsx` | Pass |
| US2.6 | No match: "No items match these filters" with Clear filters | `LP` → "replaces the table by "No items match these filters"…" | `AssetTable.tsx` | Pass |
| US3.1 | Selecting a row (click, Enter, Space) sets `asset`, `aria-current`, panel header | `LP` → "selects a row by clicking its button or the row, and by Enter and Space…", "opens the selected item in the panel…"; `AssetDetail.spec.tsx` → "shows a word: type · key…" | `AssetTable.tsx`, `AssetDetail.tsx` | Pass |
| US3.2 | Row play button "Play kitabu"/"Pause kitabu", one at a time; unplayable file reported | `LP` → "plays, becomes "Pause cat"…", "reports a file that cannot be played…"; `PlayButton.spec.tsx`; `model/useAudioPlayback.spec.tsx` | `PlayButton.tsx`, `useAudioPlayback.ts` | Pass (real decoding: manual) |
| US3.3 | Panel player: "Play audio of …", duration, "No audio yet" | `AssetDetail.spec.tsx` → "has a play/pause button named "Play audio of cat" and the length…", "reports audio that cannot be played…"; `model/duration.spec.ts` | `AssetAudio.tsx` | Pass |
| US3.4 | Grapheme sounds; phoneme's sounds | `AssetDetail.spec.tsx` → "shows a grapheme with its sounds…", "shows a phoneme with the sounds that use it…" | `AssetSounds.tsx` | Pass |
| US3.5 | "Used by": apps, contents with `langCode` and link, references; "Not used yet" | `AssetDetail.spec.tsx` → "lists where it is used…", the word case ("Not used yet") | `AssetUsedBy.tsx` | Pass |
| US3.6 | Selected id that no longer exists: message and a clearing button | `AssetDetail.spec.tsx` → "says "This item no longer exists"…", "shows another failure with Try again" | `AssetDetail.tsx` | Pass |
| US3.7 | Contributor: no Edit, upload, remove or Delete | `AssetDetail.spec.tsx` → "has no edit controls for a contributor…"; `LP` → "shows no Edit button…", "shows no Delete button…"; `AssetAudio.spec.tsx` → "shows a contributor no upload, replace or remove" | `LibraryPage.tsx` | Pass |
| US4.1 | "Add a word" dialog with the form and optional audio; saves, uploads, closes, reloads, selects | `AddAssetDialog.spec.tsx` → "creates a word with its audio, reports it, then closes"; `LP` → "adds an item of the current tab…" | `AddAssetDialog.tsx` | Pass |
| US4.2 | Audio upload fails after create: item kept and selected, dialog says so | `AddAssetDialog.spec.tsx` → "keeps the item created and says the audio was not saved…" | `AddAssetDialog.tsx` | Pass |
| US4.3 | Each tab's dialog; no audio file for letters and phonemes | `AddAssetDialog.spec.tsx` → the `it.each` (five types), "creates a letter, a phoneme, a syllable and a sentence without audio"; `PhonemeForm`, `SyllableForm`, `SentenceForm` specs | `AddAssetDialog.tsx`, the forms | Pass |
| US4.4 | Edit: type's form (letter: image and sounds); row and panel update | `EditAssetDialog.spec.tsx` → "edits a %s…", "edits a letter with its image and its sounds…"; `LP` → "updates the row and the panel in place after saving…" | `EditAssetDialog.tsx`, `AssetActions.tsx` | Pass |
| US4.5 | Upload, replace, remove audio (type and 5 MB checked) | `AssetAudio.spec.tsx` (all); `LP` → "uploads audio for a word: the panel and the row show it…" | `AssetAudio.tsx` | Pass |
| US4.6 | Delete: confirm, selection clears, focus to the list, reloads | `AssetActions.spec.tsx` → "deletes a %s after a confirmation…"; `LP` → "deletes the selected item…", "falls back to the last page that has items…" | `AssetActions.tsx`, `LibraryPage.tsx` | Pass |
| US4.7 | Referenced: "is used by N contents…" with "Show where" to Used by | `AssetActions.spec.tsx` → "refuses a letter that contents use (409 REFERENCED)…", the syllable and phoneme cases; `LP` → "refuses a referenced letter with the notice…" | `AssetActions.tsx` | Pass |
| US4.8 | Any failure: server message, values kept | `AddAssetDialog.spec.tsx` → "shows the server's message and keeps what was typed"; `EditAssetDialog.spec.tsx` → "shows the server's message and keeps what was typed when saving fails"; `AssetAudio.spec.tsx` → 413/415 | forms and dialogs | Pass |
| US4.9 | Contributor: no add, snapshot, edit, audio or delete; read-only note | `LP` → "offers "Add or upload" to editors; a contributor sees the read-only note instead", "shows a contributor no snapshot button" | `LibraryPage.tsx` | Pass |
| US5.1 | Snapshot: busy, then "Snapshot <id> created", id shown | `SnapshotAction.spec.tsx` → "is busy and ignores a second press…"; `LP` → "takes a snapshot: the status says so and the filter bar shows the new id" | `SnapshotAction.tsx` | Pass |
| US5.2 | `unchanged: true`: "No changes since <id>" | `SnapshotAction.spec.tsx` → "says "No changes since <id>"…"; `mock/library.spec.ts` → snapshots | `SnapshotAction.tsx` | Pass |
| US5.3 | Failure shows its message, id unchanged | `SnapshotAction.spec.tsx` → "shows a %s failure and no snapshot message", "shows a network failure…" | `SnapshotAction.tsx` | Pass |
| US6.1 | Sidebar: Languages and Library, no old items | `permissions.spec.ts`; `SideNav.spec.tsx` ("groups a user's links…") | `permissions.ts` | Pass |
| US6.2 | Old URLs redirect, history replaced | `app/pages/LibraryRedirect.spec.tsx` (all) | `LibraryRedirect.tsx`, `routes.tsx` | Pass |
| US6.3 | Every former capability available (table below) | see below | n/a | Pass |
| FR-037 to FR-039 | Client and mock follow the contract | `http/library.spec.ts`, `libraryDto.spec.ts`, `syllables.spec.ts`, `sentences.spec.ts`, `words.spec.ts`, `dto.spec.ts`, `createHttpApi.spec.ts` (122 members); `mock/library.spec.ts`, `phrases.spec.ts`, `lexicon.spec.ts` | `src/shared/api` | Pass |
| FR-040, FR-041 | jest-axe per tab, dialog and detail; keyboard-operable | `a11y.spec.tsx` → "the language library"; `LibraryPage.keyboard.spec.tsx` | all | Pass |
| FR-042 | 320 px and 200% zoom | Manual (section 5): jsdom has no layout | n/a | Pending |
| FR-044 | The one heading exception | `navLabels.spec.tsx` → "the library is the one section whose heading differs from its link" | `permissions.ts` | Pass |

### Former Graphemes and Words capabilities (SC-002, US6 scenario 3)

| Former capability | Where it is now | Spec file → test name |
| ----------------- | --------------------------- | --------------------- |
| Create a grapheme (text required, notes, language, 409 duplicate) | Add or upload → Letters & sounds | `GraphemeForm.spec.tsx` (create, failure keeps values); `AddAssetDialog.spec.tsx` |
| Edit grapheme text and notes | Edit | `GraphemeForm.spec.tsx`; `EditAssetDialog.spec.tsx` → "edits a letter…" |
| Grapheme image: upload, replace, remove | Edit (letter) | `GraphemeImage.spec.tsx` (all, through a test host) |
| Sounds: add (existing or new phoneme), remove, play, upload/replace/remove audio | Edit (letter); sounds also in the panel | `SoundsSection.spec.tsx` (all); `AssetDetail.spec.tsx` → grapheme case |
| Delete a grapheme (confirmation, 409 in use by a word, 409 `REFERENCED` notice, busy) | Delete in the panel | `GraphemeForm.spec.tsx` (delete cases); `AssetActions.spec.tsx` |
| Where a grapheme is used | "Used by" in the panel | `AssetDetail.spec.tsx` → "lists where it is used…" |
| Create a word (text, auto-filled segments, 409 duplicate, read-only until graphemes load) | Add or upload → Words | `WordForm.spec.tsx`; `SegmentBuilder.spec.tsx` (unchanged); `AddAssetDialog.spec.tsx` |
| Edit word text and segments | Edit | `WordForm.spec.tsx`; `EditAssetDialog.spec.tsx` |
| Word audio: play, upload, replace, remove | Panel audio section | `AssetAudio.spec.tsx` (replaces `WordAudio.spec.tsx`) |
| Delete a word (confirmation, `REFERENCED` notice) | Delete in the panel | `WordForm.spec.tsx`; `AssetActions.spec.tsx` |
| Where a word is used | "Used by" | `AssetDetail.spec.tsx` |
| List sorted by text with audio state; follows the language picker | Table and tabs | `LP` (table, language change) |
| Language change in the middle of a create | The forms report `stillChosen` to the dialog | `GraphemeForm.spec.tsx`, `WordForm.spec.tsx`, `AddAssetDialog.spec.tsx` |
| Not-found item page | "This item no longer exists" | `AssetDetail.spec.tsx` |
| Contributors read-only | No write controls | `LP`, forms' read-only cases |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| No languages configured | `RequireLanguage` states kept by `LibraryPage` (existing `LanguageSelector.spec.tsx`) | Pass |
| `usedBy`/snapshot not delivered yet (`[]`, `null`) | `LP` → "Not used yet", "no snapshot yet" | Pass |
| Rapid filter changes: latest answer wins | `useAsync.spec.tsx` (existing); `LP` → "announces once per result set…" | Pass |
| Selected item hidden by filters | `LP` → "keeps the panel open for an item the filters hide" | Pass |
| Deleting the last item of a page beyond page 1 | `LP` → "falls back to the last page that has items…" | Pass |
| Phoneme delete: plain 409 | `AssetActions.spec.tsx` → "shows a phoneme's plain 409…" | Pass |
| Gloss and tag limits (500, 20, 1 to 40, no repeats) | `wordRules.spec.ts`; `WordForm.spec.tsx`; `mock/lexicon.spec.ts` | Pass |
| One action at a time per control | `SyllableForm.spec.tsx`, `AssetAudio.spec.tsx`, `AssetActions.spec.tsx`, `SnapshotAction.spec.tsx` | Pass |
| Refused audio file (type, 5 MB), 413, 415 | `AssetAudio.spec.tsx`, `AddAssetDialog.spec.tsx` | Pass |
| Redirect of an id that needs escaping | `LibraryRedirect.spec.tsx` | Pass |
| Arabic (right-to-left) text in a `bdi` with `dir=auto` and `lang`; IPA `dir=ltr`; inputs take language and direction; line height 1.5; font fallbacks (T024) | `content-text.spec.tsx`; `AssetTable.spec.tsx`; `AssetDetail.spec.tsx`; `PhonemeForm.spec.tsx`; `app/fonts.spec.ts` | Pass |
| Keyboard selection focuses the detail heading and announces "Details: <text>"; mouse selection does not (T025) | `LibraryPage.keyboard.spec.tsx` | Pass |
| One sound at a time across rows and panel; stops on tab, filter, page, language or selection removal; replaced audio remounts the player (T026) | `LibraryPage.spec.tsx` (playing); `AssetDetail.spec.tsx` (player); `AssetAudio.spec.tsx` | Pass |
| Pending search does not leak to the next tab; manual tab activation; no request with the old page after a language switch; failed list hides stale rows; page clamp; "Page X of Y"; no top-bar picker on `/library` (T027) | `LibraryPage.spec.tsx`; `AssetFilterBar.spec.tsx`; `libraryParams.spec.ts`; `TopBar.spec.tsx` | Pass |
| Code-point truncation, 100-character limits, NFC before sending, `limit=50` always, `q` trimmed in the mock, open reference kinds, nullable `createdBy` (T028) | `shared/lib/text.spec.ts`; `wordRules.spec.ts`; `graphemeRules.spec.ts`; `assetRules.spec.ts`; `libraryParams.spec.ts`; `WordForm.spec.tsx`; `PhonemeForm.spec.tsx`; `http/library.spec.ts`; `http/graphemes.spec.ts`; `mock/library.spec.ts`; `dto.spec.ts` (missing gloss/tags) | Pass |
| Audio address off the API origin, or `data:`/`blob:`/script, is dropped: no play button (T029) | `libraryDto.spec.ts`; `AssetTable.spec.tsx` | Pass |

## 5. Manual & Exploratory Checklist

- [ ] Against the real API once spec 019 ships: every tab lists, filters and pages; "Used by" and snapshots show real data
- [ ] Audio plays from the real `audioUrl` (session cookie on the same host); a replaced recording is not served from cache
- [ ] Keyboard-only navigation of the whole page, dialogs included, with a visible focus ring
- [ ] Screen reader (NVDA / VoiceOver): tabs, the "Showing X of N" announcement, the play buttons' names, dialogs, delete and "Show where"
- [ ] 320 px width: no sideways page scroll, the table scrolls inside its card, the panel stacks under the list
- [ ] 200% zoom and light and dark schemes
- [ ] The language picker appears once on `/library` (the page header's; the top bar's is hidden there, T027)
- [ ] Arabic or Hebrew content in a screen reader and with a Noto font installed: order, punctuation and shaping of words, glosses and the "Delete word ...?" confirmation
- [ ] `npm run smoke:prod` in a machine with Edge or Chrome (it needs one; not available in the Docker image)

## 6. Results

### Latest `npm run verify`

Run in Docker (`node:22.23.3-bookworm-slim`) on `016-language-library` rebased on `main` (`a1fb50d`), after T024 to T030.

| Gate      | Result | Notes |
| --------- | ------ | ----- |
| lint      | Pass   | oxlint: 0 warnings, 0 errors |
| typecheck | Pass   | `tsc -b`, strict |
| test      | Pass   | 212 suites, 4409 tests. In the first full run five heavy suites (`NavDrawer`, `ImportDialog`, `PublishPage`, `DocumentForm`, `ContentFormPage`) failed (four on 15 to 60 s test timeouts, one on a missing region while the machine was loaded); re-run alone they pass (5 suites, 81 tests) |
| build     | Pass   | Vite build; the `library` chunk stays lazy |
| size      | Pass   | chunk graph: 68 chunks, no cycles; initial JS 137.40 kB gzip (budget 150 kB) |
| `smoke:prod` | Not run | needs Edge or Chrome, not in the Docker image |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/features/library/components` | 93.81% | 91.48% | 95.12% | 94.28% |
| `src/features/library/model` | 98.24% | 91.78% | 100% | 100% |

(`npx jest --coverage src/features/library`: 20 suites, 207 tests; `index.ts` is a re-export.)

## 7. Known Gaps & Risks

- `npm run smoke:prod` was not run (no Edge or Chrome in the Docker image); the chunk graph and size gates pass.
- No syllable or sentence content can reference a library item in the mock, so the mock never answers `REFERENCED` for them;
  the page's handling is tested with a stubbed rejection.
- Live-region and focus behaviour is checked in jsdom; screen-reader output is not.
- Content fonts are installed-font names only (Noto Sans, Noto Sans Arabic): a machine without them falls back to the system font; no web font is downloaded.
- Language-aware sorting and a tag filter are not built (decided: sorting is server side, later).
- Audio from another origin is deliberately not played; test runs the app and the API on one host (decision D10), so no blob fallback exists.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer |      |      |          |
