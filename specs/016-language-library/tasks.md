# Tasks: 016-language-library

**Jira**: [CLT-121](https://curiouslearning.atlassian.net/browse/CLT-121) · **Input**: [spec.md](spec.md),
[plan.md](plan.md), [research.md](research.md), backend contract
`cl-cms-express-api/specs/019-language-library/contracts/language-library-contract.md`. Front end only; no API change
(the backend contract revision `517948f` settled every gap; notes in research R10).

Branch `016-language-library` from `015-ux-visual-design` (015's shared components, `mono` variant, `selectedRow` token and
nav groups must be implemented before T008; this spec does not re-specify them). One commit per task: its tests (written
first, seen failing), its code and its `[X]`; `npm run verify` passes before each (run in Docker:
`node:22.23.3-bookworm-slim`, repo mounted). Subject `<type>(016-language-library): <TaskID> <summary>`, body
`Spec: specs/016-language-library/tasks.md#<TaskID>`, trailer `Refs: CLT-121`. `[P]` tasks touch different files and may be
built in parallel, but each is its own commit, in order.

## Phase 1: Spec

- [X] T001 Spec artifacts: `spec.md`, `plan.md`, `research.md`, `tasks.md` (one `docs(016-language-library)` commit)

## Phase 2: API client (foundation for every story)

- [X] T002 Types and word fields: in `src/shared/api/types.ts` add `AssetType`, `ASSET_TYPES`, `LibraryAssetSummary` (with `pronunciation`),
      `LibraryAssetDetail` (discriminated `detail`), `SoundView`, `SegmentView`, `AssetUsedBy`, `LibrarySummary`,
      `LibrarySnapshot`, `SnapshotItem`, `LibrarySnapshotDetail`, `CreatedSnapshot` (with `unchanged`), `Page<T>`, `Syllable` (text
      and audio, no segments), `Sentence` and their
      `…Input`/`…Patch`; `Word` gains `gloss` and `tags`, `WordInput`/`WordPatch` accept them. End to end for words: the
      `word` decoder (`withDefault`: `gloss` null, `tags` `[]`), `http/words.ts` (sent only when given; `""` clears
      `gloss`), the mock (`WordRecord`, `toWord`, create/update validation: gloss <= 500, tags <= 20, each 1-40 trimmed,
      no duplicates, 400 otherwise), `sw` fixtures with glosses and tags; specs `dto.spec.ts`, `words.spec.ts`,
      `lexicon.spec.ts` (red first: absent fields default; a PATCH replaces tags); fix any spec reading the old `Word`
- [X] T003 Syllables and Sentences APIs: `SyllablesApi` and `SentencesApi` in `CmsApi.ts` (members as the plan), `syllables`
      and `sentences` on `CmsApi`; `http/syllables.ts`, `http/sentences.ts` (+ specs with contract-shaped fixtures: list,
      create `201`, patch, delete `204`/`409 REFERENCED`, usages, `PUT` multipart audio, `DELETE` audio, `audioUrl`) and
      their decoders in `dto.ts`; mock `phrases.ts` (`mockSyllables`, `mockSentences`: validation, text unique per
      language (409), editor role (403), `REFERENCED` from the mock usages, audio store like words) + `db.ts` collections +
      `sw` fixtures (syllables, sentences) + `phrases.spec.ts`; wired in `createHttpApi.ts` and `createMockApi.ts`
- [X] T004 Library API, interface and mock: `LibraryQuery`, `LibraryApi`, `CmsApi.library`; `mock/library.ts` (+ spec, red
      first): registry derived on every read from graphemes, phonemes, words, syllables and sentences (key
      `<lang>.<type>.<slug>`, audio-state rules of contract §1, `usedByApps` from `usagesOf`); `summary` (counts, missing
      audio, `latestSnapshotId`); `assets` (`q` contains case-insensitive, `audio`, `usedBy` any/none/app id, `sort`,
      `limit` 1-200, `offset`, `total` ignoring paging, 400 on invalid); `asset` (detail with sounds, word segments and
      `usedBy` contents and references; 404 for unknown ids; 400 for an unknown `usedBy` app id; `pronunciation` as the
      contract defines it); `usages`; snapshots (`createSnapshot` editor-only, id
      `<lang>-<date>.<n>`, digest, returns the latest with `unchanged: true` (else a new one, `false`), 400 unknown language; `latestSnapshot` 404 when
      none; `snapshot` 404; `snapshots` newest first); `http/library.ts` is a temporary stub whose members reject with
      `NotImplementedError` (replaced by T005)
- [X] T005 Library API, HTTP client: `http/libraryDto.ts` and `http/library.ts` (+ specs with the contract's example
      bodies): `summary`, `assets` (query string omitting unset values), `asset`, `usages`, `createSnapshot`,
      `latestSnapshot`, `snapshot`, `snapshots`; `audioUrl` and `SoundView.audioUrl` made absolute against the API base
      (`baseUrl`) with a version query from `updatedAt`; `unchanged` decoded on the snapshot POST answer; `references[].type` decoded as a string (R10 G7); errors map
      through the existing transport; update the member-count comment in `createHttpApi.ts`; remove the stub

## Phase 3: Browse, filter, inspect (US1, US2, US3; P1)

- [X] T006 [P] View model: `model/libraryParams.ts` (`parseView`, `writeView`, `withTab`, `typeOf`) and `model/assetTypes.ts`
      (`ASSET_TABS`: id, label, `AssetType`, singular noun, empty-state copy) with specs (red first): defaults, unknown
      values, `q` clipped to 100, `page` < 1 -> 1, tab change clears the rest, round trip, stable key order
- [X] T007 [P] Playback: `model/useAudioPlayback.ts` (one `Audio` at a time, `play(id, url)`, `stop()`, state
      `idle | playing | error`, cleanup on unmount; reuses `playAudio` where it fits) and `components/PlayButton.tsx`
      (name "Play <text>" / "Pause <text>", `IconButton` with the play and pause icons from `@mui/icons-material`,
      error shown by the caller) with specs: starting another stops the first, end resets, failure sets the error, jest-axe
- [X] T008 Page shell and tabs (US1): `loadLibrary` and `LibraryPage` (lazy) in `sectionLoaders.ts`/`lazyPages.ts`, the
      `/library` route in `routes.tsx`, `src/features/library/index.ts`; `LibraryHeader` (eyebrow `LanguageSelector`,
      title, D1 description; action slots empty for now), MUI `Tabs` named "Asset types" with counts from
      `library.summary`, `tabpanel` labelled by its tab, `RequireLanguage`, URL sync with `useSearchParams`, language
      change clears `page` and `asset`, summary loading/error/Retry; `LibraryPage.spec.tsx` (red first): US1 scenarios 1,
      2, 3, 4, 6 (summary part), 7; run `npm run size` and keep the entry chunk unchanged (the chunk is lazy)
- [X] T009 Filter bar (US2): `AssetFilterBar.tsx` on 015's `FilterBar`: audio select, "Used by" select (options from
      `apps.list()`, "Not used yet"), search box (`maxLength` 100, 300 ms debounce), the summary sentence in a polite
      `role="status"` ("Showing X of N · snapshot <id in mono>" or "no snapshot yet"); `AssetFilterBar.spec.tsx`: US2
      scenarios 1 to 4 (written URL, live region announced once per result set), a `usedBy` 400 shows its message with "Clear filters", jest-axe
- [X] T010 Table, paging and selection (US1, US2): `AssetTable.tsx` in a compact `SectionCard` inside `ListDetailLayout`
      (columns per FR-010, first-cell selection button with `aria-current`, `selectedRow` highlight, `PlayButton` and audio
      `StatusChip` (green Linked, amber Missing), "N apps"/"Not used yet", second line "gloss · /pronunciation/", previous rows kept while loading, empty state and
      "No items match these filters" + Clear filters, error + Retry), Previous/Next/"Page p of q" pager, one audio at a
      time; wired into `LibraryPage`; specs: US1 scenarios 3, 5, 6 (list part); US2 scenarios 5, 6; selection by mouse and
      keyboard; a play error is reported in a polite status; jest-axe for each of the five tabs with rows
- [X] T011 Detail panel (US3): `AssetDetail.tsx`, `AssetAudio.tsx` (player only), `AssetSounds.tsx`, `AssetUsedBy.tsx`;
      `shared/ui/usage-list.tsx` exports `contentHref(appId, contentId, schemaRevision?)` (existing callers unchanged);
      loading, 404 ("This item no longer exists" + Clear), error + Retry, nothing selected; header with type · key (mono),
      text, gloss, pronunciation, tags; sections as independent components in one column; specs: US3 scenarios 1 to 7
      (one case per type), jest-axe per type, a spec proving a section can be added without touching the others
      (renders an extra child in the column)

## Phase 4: Edit (US4, US5; P2)

- [X] T012 Host the existing forms in dialogs: `GraphemeForm` and `WordForm` take `onCreated`, `onDeleted`, `onClose`
      (and `allowDelete`, default true) instead of `navigate`/`Link`/`detailPath`/`wordPath`; `WordForm` gains gloss and
      tags fields (FR-029); `GraphemeImage`/`SoundsSection` unchanged except their feature index exports; export
      `GraphemeForm`, `GraphemeImage`, `SoundsSection`, `WordForm`, `SegmentBuilder`'s failure type from the feature
      indexes; the old pages pass callbacks that navigate, so everything stays green; port to the form specs the page
      cases that exercised them (create reports and stays in the dialog flow, a 409 `REFERENCED` notice, a language
      change mid-create); keep every existing assertion otherwise
- [X] T013 [P] New forms: `PhonemeForm` (label required, IPA optional, `phonemes.create`/`update`), `SyllableForm` (text 1-100),
      `SentenceForm` (text 1-500, gloss <= 500; `null`/`""` clears) in `features/library/components`, each following
      `GraphemeForm`'s patterns (trim, field errors with `aria-describedby`, one action at a time, server messages, read-only
      without `editable`) with specs and jest-axe
- [X] T014 Add or upload (US4 1 to 3, 8, 9): `AssetDialog` (shared dialog shell: title, close, busy), `AddAssetDialog` per tab
      (`GraphemeForm`, `PhonemeForm`, `SyllableForm`, `WordForm` with the language's graphemes, `SentenceForm`), optional
      audio file for words, syllables and sentences (checked with `checkFile`), upload after create, partial-failure message,
      select the new item and reload summary and list; "Add or upload" in `LibraryHeader` for editors; contributors see no
      button and the read-only note; specs for each type, partial failure and jest-axe per dialog
- [X] T015 Edit (US4 4, 8): `EditAssetDialog` and `AssetActions` (Edit button; grapheme edit = form + image + sounds section;
      others = their form with `allowDelete={false}`); saving updates the row and panel in place (`refresh` counter), the
      list keeps its page; specs per type and jest-axe per dialog
- [X] T016 Audio actions (US4 5): `AssetAudio` gains "Upload audio"/"Replace audio" (hidden file input, `checkFile`, `PUT`) and
      "Remove audio" (confirm) for words, syllables and sentences; busy and error states; the row and summary counts
      refresh; specs: upload, replace, remove, refused file (type, 5 MB), 413/415, contributor
- [X] T017 Delete (US4 6, 7): Delete in `AssetActions` for all types (confirm, `remove`, `REFERENCED` -> `ReferencedNotice`
      with "Show where" moving focus to "Used by", other errors), on success clear the selection, reload summary and list,
      fall back to the last non-empty page, move focus to the table; specs for each type incl. the 409 notice and a phoneme
      plain 409
- [X] T018 Snapshots (US5): `SnapshotAction` ("Take snapshot", editors) in `LibraryHeader`: busy, polite status "Snapshot <id>
      created" / "No changes since <id>" (from the answer's `unchanged`), errors, summary reload; `SnapshotAction.spec.tsx`
      (US5 scenarios 1 to 3) and jest-axe

## Phase 5: Replace the old pages (US6; P2)

- [X] T019 Cut-over: `permissions.ts` (the "Letters & sounds" and "Words" items out, "Library" in the Language library group after
      Languages) with `permissions.spec.ts`/`SideNav.spec.tsx`; breadcrumb "Language library / Library" and `h1` "Language
      library" as the explicit exception of FR-044: amend 015's `src/app/navLabels.spec.tsx` to name `/library` as the one
      route whose nav label differs from its `h1` (the three-way check stays for every other route); routes: `graphemes` and `words` groups become the redirects of
      FR-034 (`LibraryRedirect.tsx` + spec, history replaced); remove `GraphemeListPage`, `GraphemeDetailPage`,
      `WordListPage`, `WordDetailPage`, `WordAudio` and their specs, the old loaders/lazy pages and the unused path
      helpers; `prefetchManifest.ts` ('/library' replaces '/graphemes', '/words') and its spec; port any remaining old-page
      cases (language-change handling is now the library's); `routes.spec.tsx`, `shell.spec.tsx`; run `npm run size` and
      `npm run smoke:prod` once
- [X] T020 Accessibility and integration: `a11y.spec.tsx` adds `/library` for each tab (rows and a selection), every dialog and
      the detail of each type; one keyboard-only spec runs US1 to US3 (tabs, filter, select a row, play, move to "Used by");
      a 320 px layout note for the manual check; fix whatever the specs find

## Phase 6: Delivery

- [X] T021 Delivery: `CHANGELOG.md` under `[Unreleased]` (Added: the Language library page, the library/syllables/sentences
      client and mock, word gloss and tags; Changed: Graphemes and Words pages replaced by the library with redirects),
      `specs/016-language-library/test-plan.md` from the template (traceability for every acceptance scenario and a row
      per former Graphemes/Words capability, coverage, `npm run verify` and `npm run smoke:prod` results, manual checks:
      320 px, zoom 200%, light and dark, keyboard and screen-reader pass, against the real API once it ships)

## Phase 7: Fixes

- [X] T022 Fix T010/T011: MUI 9 colour values on `color` props (`textSecondary`, or `sx` for a palette path), as `styling.spec.ts` requires; the
      commits of T010 and T011 failed that spec, found by the checkpoint `npm run verify`
- [X] T023 Fix T016: the T016 commit carried a failing assertion (focus to Upload after a removal ran before the panel reload,
      and the dialog's focus return overrode it); focus now moves when the reloaded asset has no audio, and the page spec
      covers it. Note: I committed T016 after a run that failed this spec (the shell chain hid the exit code)
- [X] T024 Fix T010/T011/T014/T015: content text carries its language and direction (`ContentText` renders `<bdi dir="auto" lang>`;
      pronunciation and IPA are separate `dir="ltr" lang="und-fonipa"` elements; inputs get `dir="auto"` and the language;
      line height at least 1.5; Noto Sans and Noto Sans Arabic as installed-font fallbacks), found by the content review
- [X] T025 Fix T014/T020: selecting a row by keyboard (Enter or Space) moves focus to the detail heading and announces "Details: <text>" in a polite
      live region; a mouse selection leaves focus alone (select-then-act), found by the frontend review
- [X] T026 Fix T012/T014: audio playback is single and stoppable: the panel player goes through the rows' `useAudioPlayback` (FR-012), the sound stops
      when the tab, filter, page or language changes or the selection is removed, its error sits in an always-mounted `role="status"`, and a
      replaced audio (new `updatedAt`) remounts the player (found by the frontend review)
- [X] T027 Fix T008/T009/T014: URL and state edge cases: the filter bar is keyed by language and tab (a pending search cannot leak), manual tab
      activation, a language switch derives page 1 and no selection in the same render (no request with the old page), a failed list hides
      the stale rows and summary, `?page` clamped to 1..1e6, "Page X of Y" in the status text, and the top bar's language picker is hidden on
      `/library` (the page header has its own) (found by the frontend review)
- [X] T028 Fix T002/T003/T008/T012/T013: limits, normalisation and the client contract: search and tag snippets cut on code points; client limits of 100
      characters for word text, grapheme text, phoneme label and IPA; text, gloss, tags, labels and IPA sent in NFC (tags normalised before the
      uniqueness check); `limit=50` always sent (`LIBRARY_PAGE_SIZE`); the mock trims `q`; `usage.references[].type` decoded as a plain string (the
      kinds are open, unknown ones render raw); snapshot `createdBy` is `string | null` (the mock gives contributors null; nothing renders it).
      Also fixes the T027 render-time derivation (a lint warning: no setState in an effect). The missing word `gloss`/`tags` default and the relative
      `audioUrl` to `${baseUrl}${path}?v=<updatedAt>` are already specified in `dto.spec.ts` and `libraryDto.spec.ts`. Decision D10: no blob fallback
- [X] T029 Fix T004: an audio address that does not end up on the API's origin (the page origin when `baseUrl` is empty) or is not http(s) is dropped by the
      HTTP decoder (`absolute()` returns null), so the row has no play button; `data:` and `blob:` stay with the mock, which does not decode (security review, LOW)
- [X] T030 Docs: `CHANGELOG.md` and `test-plan.md` catch up with T024 to T029 (traceability rows, checklist, known gaps; results refreshed after the final gate)

## Dependencies and order

- T002 -> T003 -> T004 -> T005 (each extends `CmsApi` and the mock; T005 removes T004's stub).
- T006, T007 [P] any time after T002 (T007 needs nothing from the API). T008 after T004 and 015 (shell, `PageHeader`,
  `FilterBar`, `ListDetailLayout`, `StatusChip`, `SectionCard`), T006. T009 after T008 and T004. T010 after T007, T009. T011
  after T010.
- T012 after T002 (independent of Phase 3). T013 [P] after T002/T003. T014 after T008, T012, T013. T015 after T011, T012, T013.
  T016 after T011 and T003. T017 after T011, T015. T018 after T008, T004.
- T019 after T014 to T018 (everything the old pages did exists). T020 after T019. T021 last.

## Report mapping (acceptance scenario -> task)

US1: 1, 2, 3, 4, 7 -> T006/T008; 5, 6 -> T008/T010. US2: 1 to 4 -> T009; 5, 6 -> T010. US3: 1 to 7 -> T007/T010/T011. US4: 1 to 3, 9 ->
T014; 4 -> T015; 5 -> T016; 6, 7 -> T017; 8 -> T014 to T017. US5: 1 to 3 -> T018. US6: 1, 2 -> T019; 3 -> T012/T019. FR-037 to FR-039
-> T002 to T005. FR-040 to FR-042 -> T010, T011, T020.
