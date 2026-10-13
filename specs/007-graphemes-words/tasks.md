---
description: "Task list for Graphemes and Words"
---

# Tasks: Graphemes and Words

**Input**: Design documents from `specs/007-graphemes-words/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/graphemes-words-contract.md](./contracts/graphemes-words-contract.md)

**Tests**: required by Constitution III. Each task writes its colocated `*.spec.ts(x)` cases first (named after the
acceptance scenarios), runs them red, then implements. Test and code ship in the same commit, so every commit passes
`npm run verify`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task serves (US1–US4)

---

## Phase 1: Foundational: the API (blocks every story)

- [X] T001 Lexicon types (`Phoneme`, `PhonemeRef`, `Sound`, `Grapheme`, `Word`, `WordSegment`, inputs and patches) in
  `src/shared/api/types.ts`; `GraphemesApi`, `PhonemesApi`, `WordsApi` in `src/shared/api/CmsApi.ts`
  (data-model.md); the mock: tables in `src/shared/api/mock/db.ts`, the English a–z seed and the words cat, dog, map in
  `seed.ts`, the contract's rules in a new `src/shared/api/mock/lexicon.ts` (400/404/409/413/415, 403 for
  contributors, data-URL files), the language delete answering 409 while the language has graphemes, phonemes or
  words (`catalog.ts`); the HTTP client gets the three namespaces as `NotImplementedError` stubs until T002. Specs:
  `mock/lexicon.spec.ts`, `db.spec.ts` (seed references), `createMockApi.spec.ts` (delete guard),
  `http/createHttpApi.spec.ts` (member list with the stubs). (FR-013)
- [X] T002 HTTP client for the contract: `PUT` in `transport.ts`; decoders `phoneme`, `sound`, `grapheme`, `word` in
  `dto.ts`; `src/shared/api/http/graphemes.ts`, `phonemes.ts`, `words.ts` (paths, methods, JSON bodies, `language`
  query, multipart field `file`, URL builders with the `v` query), wired into `createHttpApi.ts`; contract fixtures in
  `src/test/contractFixtures.ts`. Specs: `dto.spec.ts`, `transport.spec.ts`, `graphemes.spec.ts`, `phonemes.spec.ts`,
  `words.spec.ts`, `createHttpApi.spec.ts` (every member's request, no stubs). (FR-013, SC-003)
- [X] T003 [P] Shared media: file rules (`checkFile` for images and audio, 5 MB) and `playAudio` in
  `src/shared/lib/media.ts`; the `MediaFile` control (image preview or Play, Upload/Replace via a hidden file input,
  Remove) in `src/shared/ui/media-file.tsx`. Specs: `media.spec.ts`, `media-file.spec.tsx`. (FR-007, FR-008, FR-012)

---

## Phase 2: User Story 1 - Choose the language I'm working on (P1)

- [X] T004 [US1] `src/features/current-language/`: `model/currentLanguage.ts` (default rule, guarded `localStorage`
  store), `components/CurrentLanguageProvider.tsx` and `current-language-context.ts` (`useCurrentLanguage`,
  `useListOnLanguageChange`), `components/LanguageSelector.tsx` (labelled select, loading, error with retry), `index.ts`;
  mounted in `src/app/layout/SignedInShell.tsx` and `AppLayout.tsx` (header, right-hand Stack). Specs:
  `currentLanguage.spec.ts`, `LanguageSelector.spec.tsx` (selector, provider and `useListOnLanguageChange`), `AppLayout.spec.tsx`.
  (US1 scenarios 1–6, FR-001, FR-002)

---

## Phase 3: User Story 2 - Maintain a language's graphemes (P1)

- [X] T005 [US2] Graphemes list: `src/features/graphemes/components/GraphemeListPage.tsx` (table: text, sounds as
  phoneme labels, image and audio indicators; row click and link to `/graphemes/:id`; "New grapheme" for editors;
  empty and no-language states), `index.ts`; `RequireLanguage` in `features/current-language`; row activation
  (`onActivate`) in `src/shared/ui/table.tsx`; the `renderSection` test helper in `src/test/renderSection.tsx`; nav item in `features/auth/model/permissions.ts`; routes in
  `src/app/routes.tsx`, lazy page in `lazyPages.ts`/`sectionLoaders.ts`, prefetch target in
  `src/build/prefetchManifest.ts`. Specs: `GraphemeListPage.spec.tsx`, `permissions.spec.ts`, `prefetch.spec.ts`.
  (US2 scenarios 1–4, FR-003, FR-004, FR-014)
- [X] T006 [US2] Grapheme detail: `GraphemeDetailPage.tsx` (load, not found, language change → list) and
  `GraphemeForm.tsx` (text required, notes; create in the chosen language then open it; save; delete with
  confirmation; server messages incl. 409; read-only for contributors), `model/graphemeRules.ts`; routes
  `/graphemes/new` (editors) and `/graphemes/:id`. Specs: `GraphemeDetailPage.spec.tsx`, `graphemeRules.spec.ts`.
  (US2 scenarios 5–10, 13–15, FR-005, FR-006, FR-011)
- [X] T007 [US2] Grapheme image: `GraphemeImage.tsx` on the detail page (preview, upload, replace, remove with
  confirmation, client and server refusals, cache-busting by `updatedAt`). Spec: `GraphemeImage.spec.tsx`.
  (US2 scenarios 11–13, FR-007, FR-012)

---

## Phase 4: User Story 3 - Give graphemes their sounds (P2)

- [X] T008 [US3] `SoundsSection.tsx` and `AddSoundForm.tsx` on the grapheme page: list sounds (label, IPA, audio
  state), add an existing phoneme the grapheme lacks, create a phoneme inline (label required, IPA optional) and add
  it, remove a sound with confirmation (409 shown), per-sound audio upload/play/replace/remove; read-only for
  contributors (Play only). Spec: `SoundsSection.spec.tsx`. (US3 scenarios 1–10, FR-008, FR-011, FR-012)

---

## Phase 5: User Story 4 - Build words from sounds (P2)

- [X] T009 [P] [US4] Segment model `src/features/words/model/segments.ts`: `soundOptions`, `autoFill` (greedy longest
  match, case-insensitive, first sound, unmatched characters), `spells`, `preview`, `move`, `removeAt`, `fromWord`,
  `toSoundIds`. Spec: `segments.spec.ts`. (US4 scenarios 1, 5–8, FR-010)
- [X] T010 [US4] Words list: `WordListPage.tsx` (text, segment preview, audio indicator, row click, "New word" for
  editors, empty and no-language states), `index.ts`, `model/wordRules.ts`; nav item, routes, lazy page, prefetch
  target. Specs: `WordListPage.spec.tsx`, `wordRules.spec.ts`, `permissions.spec.ts`, `prefetch.spec.ts`. (US4 scenarios 1–3, FR-003, FR-004, FR-014)
- [X] T011 [US4] Word detail: `WordDetailPage.tsx` (load word and the language's graphemes, not found, language change
  → list), `WordForm.tsx` (text required; create then open; save; delete with confirmation; server messages incl.
  409; read-only for contributors), `SegmentBuilder.tsx` (ordered chips, add from a select of all sounds, move
  earlier/later and remove with focus management, "Auto-fill from text", spelling notice, unmatched notice); routes
  `/words/new` (editors) and `/words/:id`. Specs: `WordDetailPage.spec.tsx`, `SegmentBuilder.spec.tsx`.
  (US4 scenarios 4–11, 13, 14, FR-005, FR-009, FR-010, FR-011)
- [X] T012 [US4] Word audio: `WordAudio.tsx` on the word page (upload, play, replace, remove with confirmation, client
  and server refusals, reload after upload). Spec: `WordAudio.spec.tsx`. (US4 scenarios 12, 13, FR-009, FR-012)

---

## Phase 6: Polish

- [X] T013 Accessibility: add `/graphemes`, `/graphemes/:id`, `/words`, `/words/:id` for each role and
  `/graphemes/new`, `/words/new` for an editor (and the not-authorized screen for a contributor) to
  `src/app/a11y.spec.tsx`. (FR-015, SC-002)
- [X] T014 README: routes and project structure.
- [X] T015 Generate `specs/007-graphemes-words/test-plan.md` from the template (traceability for every acceptance
  scenario, coverage from `npm run test:coverage`, latest `npm run verify`).
- [X] T016 Update `CHANGELOG.md` under `[Unreleased]` with a link to the spec folder.

## Dependencies

- T001 → T002; T001 → every UI task (they call the mock).
- T003 → T007, T008, T012.
- T004 → T005, T006, T010, T011.
- T005 → T006 → T007 → T008 (same page).
- T009 → T011; T010 → T011 → T012.
- T013 after T012; T015, T016 last.

## Phase 7: Fixes found while implementing

- [X] T017 Stabilize `src/features/languages/components/LanguageForm.spec.tsx` "adds a language from /languages/new"
  (failing intermittently under `npm run verify` since T002): the form reloads the list before it navigates, so the
  new row can show while the URL is still `/languages/new`; the test now waits for the navigation.

## Phase 8: QA round 1 and the contract update (2026-10-13)

- [X] T018 Re-copy the updated contract (cache headers, WAV/WebM aliases, upload answers) into `contracts/`, and update
  the wording that called those points open: spec Assumptions, research R4–R6, data-model, test-plan §7
- [X] T019 Fix T003/T001: accept `audio/x-wav`, `audio/wave`, `audio/vnd.wave` and `video/webm` as audio in
  `src/shared/lib/media.ts` (`checkFile`, `acceptFor`) and the mock (`lexicon.ts`), which stores them as `audio/wav` and
  `audio/webm`; a test per alias
- [X] T020 Fix T002/T008/T012: decode the upload answers (`Sound`, `Word`), type them in `CmsApi`, and use them instead
  of reading the grapheme or word again; update the "body not read" comments
- [X] T021 Fix T011: auto-fill with no match keeps the existing segments and only shows the message
- [X] T022 Fix T006/T011: when the language changes while a create is in flight, stay on the new language's list
  instead of opening the created item
- [X] T023 Fix T006/T008/T011: Save and Delete are busy while a delete is pending; when a phoneme is created but adding
  it as a sound fails, keep it selected in the Phoneme select and clear the label, so a retry doesn't 409
- [X] T024 Fix T003/T004/T008/T011: focus after removing a file or a sound goes to the upload control or the section
  heading; after removing the last chip without a "Sound to add" select, to the segments heading; the picker's load
  error is visible text; SegmentBuilder.spec asserts focus where it didn't
- [X] T025 Fix T004/T005/T011: clear the oxlint warnings (refs read during render in `CurrentLanguageProvider`,
  `setState` in an effect in `SegmentBuilder`, a non-component export in `renderSection.tsx`)
- [X] T026 Fix T006/T008/T011: a retry action on load errors (grapheme page, word page, AddSoundForm phoneme list); a
  failed graphemes load on a word page still shows the word read-only, with the segment builder in an error state
- [X] T027 Fix T011: test the duplicate-text 409 when renaming a word
- [X] T028 Record QA round 1 in `test-plan.md` and `CHANGELOG.md`

## Phase 9: QA round 2 follow-ups (2026-10-13)

- [X] T029 Fix T020: state changes after an action apply to the latest grapheme or word (functional updates through
  `setData`), patching only the fields the action owns, so a slow upload or removal no longer drops a sound added, or
  a rename saved, meanwhile (`SoundsSection`, `GraphemeImage`, `WordAudio`, the detail pages); held-open tests
- [X] T030 Fix T026: when a word page's graphemes fail to load, only the segment builder is disabled; editors can still
  edit the text, manage the audio and delete, and saving keeps the segments loaded with the word
- [X] T031 Fix T026: test `/words/new` when the graphemes fail: read-only, no "Create word", editable after a retry
- [X] T032 Record QA round 2's follow-ups (T029–T031) in `test-plan.md`

## Phase 10: Contract update and the real API (2026-10-13)

- [X] T033 Accept `audio/mp3` as audio (contract update): `checkFile` and `acceptFor` in `src/shared/lib/media.ts`;
  the mock stores it as `audio/mpeg`; re-copy the contract; tests
- [X] T034 Show the first validation detail of a 400 `VALIDATION_ERROR` whose message is generic ("Request
  validation failed"), so the person learns which field and why (cl-cms-express-api 009 answers schema failures so)
- [X] T035 Mock: a list for an unknown language answers `[]`, as the real API does (a missing language stays 400)

## Phase 11: Final QA follow-ups (2026-10-13)

- [X] T036 Fix T004: the header's picker refreshes its language list right after a language is added, renamed or
  deleted on `/languages` (`useRefreshLanguages` from `features/current-language`, called by the languages feature);
  a deleted chosen language falls back to English, else the first language
- [ ] T037 Record T034 (the error text change on every endpoint), T035 and T036 in `CHANGELOG.md` and `test-plan.md`
