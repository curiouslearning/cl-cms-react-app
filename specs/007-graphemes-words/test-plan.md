# Test Plan: Graphemes and Words

**Feature**: `specs/007-graphemes-words/` | **Branch**: `007-graphemes-words` (from `006-circleci`) | **Date**: 2026-10-13
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the header's language picker, its default and memory (`features/current-language`).
- US2: the Graphemes list and a grapheme's page: text, notes, delete, image (`features/graphemes`).
- US3: a grapheme's sounds, inline phonemes and sound audio (`features/graphemes`).
- US4: the Words list and a word's page: text, segment builder, audio (`features/words`).
- The contract v1 API in both implementations: the mock (`src/shared/api/mock/lexicon.ts`, seed) and the HTTP client
  (`src/shared/api/http/{graphemes,phonemes,words}.ts`, decoders in `dto.ts`, `PUT` in `transport.ts`).
- Shared pieces: `src/shared/lib/media.ts`, `src/shared/ui/media-file.tsx`, row activation in `src/shared/ui/table.tsx`.

### Out of scope

- The backend (cl-cms-express-api feature 009): the HTTP client is checked against the fake server only, never a
  live API. Real object-storage serving (authenticated GET of files, caching headers) is not exercised.
- Reordering a grapheme's sounds and editing or deleting phonemes in the UI (the API clients provide them; spec
  Assumptions).
- The FTM seeder and GCS driver (backend).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event       | `src/features/{current-language,graphemes,words}/components/*.spec.tsx`, `src/shared/ui/{media-file,table}.spec.tsx`, `src/app/layout/AppLayout.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/*/model/*.spec.ts`, `src/shared/lib/media.spec.ts` |
| API contract (HTTP)        | Jest + `fakeFetch` (records method, path, query, JSON body, multipart) | `src/shared/api/http/{graphemes,phonemes,words,dto,transport,createHttpApi}.spec.ts` |
| API rules (mock)           | Jest                                            | `src/shared/api/mock/lexicon.spec.ts`, `db.spec.ts` |
| Accessibility              | `jest-axe` on every new page and the app-wide route sweep | page specs + `src/app/a11y.spec.tsx`        |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build and size             | Vite production build, chunk graph, 150 kB gate | `npm run build`, `npm run size`                  |
| Real browser (exploratory) | playwright-core driving Edge on a mock-mode production build | throwaway script, results in §5 |

**Environments**: Node 22.23.2, Jest 30 + jsdom (automated); Microsoft Edge (headless, playwright-core 1.63) on
`vite preview` of a `VITE_API_MODE=mock` build at 1280×900 and 390×800 (exploratory).

## 3. Traceability Matrix

Spec files are named after their target; `LS` = `features/current-language/components/LanguageSelector.spec.tsx`,
`GL` = `GraphemeListPage.spec.tsx`, `GD` = `GraphemeDetailPage.spec.tsx`, `GI` = `GraphemeImage.spec.tsx`,
`SS` = `SoundsSection.spec.tsx`, `WL` = `WordListPage.spec.tsx`, `WD` = `WordDetailPage.spec.tsx`,
`SB` = `SegmentBuilder.spec.tsx`, `WA` = `WordAudio.spec.tsx`, `SG` = `features/words/model/segments.spec.ts`.

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1. Header picker lists every language, English chosen | `LS` → "lists every language, with English chosen when nothing is remembered"; `AppLayout.spec.tsx` → "has a language picker in its upper right, English by default, kept across a reload (spec 007, US1)" | `LanguageSelector.tsx`, `AppLayout.tsx` | ✅ Pass |
| US1 | 2. No English → first language | `LS` → "takes the first language when there is no English"; `currentLanguage.spec.ts` → "takes the first language when there is no English" | `currentLanguage.ts` | ✅ Pass |
| US1 | 3. Choice survives a reload | `LS` → "remembers the choice in this browser"; `AppLayout.spec.tsx` (as above) | `CurrentLanguageProvider.tsx` | ✅ Pass |
| US1 | 4. Remembered language gone → default | `LS` → "uses the default when the remembered language no longer exists" | `currentLanguage.ts` | ✅ Pass |
| US1 | 5. Storage refused → still works | `LS` → "still works when the browser refuses storage"; `currentLanguage.spec.ts` → "works without storage: nothing is remembered and nothing throws" | `currentLanguage.ts` | ✅ Pass |
| US1 | 6. Languages fail to load → says so, retry | `LS` → "says when the languages cannot be loaded, and retries"; "keeps the last list when a refresh fails" | `LanguageSelector.tsx` | ✅ Pass |
| US2 | 1. Table of graphemes by text with sounds, image, audio | `GL` → "lists the chosen language's graphemes by text, with their sounds, image and audio" | `GraphemeListPage.tsx` | ✅ Pass |
| US2 | 2. List follows the picker | `GL` → "follows the language picker"; "says when the language has no graphemes yet" | `GraphemeListPage.tsx` | ✅ Pass |
| US2 | 3. Row opens `/graphemes/:id` (pointer or link) | `GL` → "opens a grapheme from its row, by pointer anywhere in the row or by its link"; `table.spec.tsx` → "activates a row clicked anywhere, but leaves clicks on its link to the link (spec 007)" | `GraphemeListPage.tsx`, `table.tsx` | ✅ Pass |
| US2 | 4. "New grapheme" for editors only | `GL` → "offers \"New grapheme\" to editors"; "is read-only for contributors"; `a11y.spec.tsx` → not-authorized screen at `/graphemes/new` for contributor | `GraphemeListPage.tsx`, `routes.tsx` | ✅ Pass |
| US2 | 5. Empty text → required, nothing sent | `GD` → "says the text is required and sends nothing"; `graphemeRules.spec.ts` → "requires a text that is not only spaces" | `GraphemeForm.tsx` | ✅ Pass |
| US2 | 6. Create in the chosen language, page opens | `GD` → "creates the grapheme in the chosen language and opens it"; "creates in the language the picker chose" | `GraphemeForm.tsx` | ✅ Pass |
| US2 | 7. Duplicate text → server's conflict message | `GD` → "shows the server's conflict message for a duplicate text"; "…when renaming onto an existing text" | `GraphemeForm.tsx` | ✅ Pass |
| US2 | 8. Edit text/notes and save | `GD` → "saves changed text and notes" | `GraphemeForm.tsx` | ✅ Pass |
| US2 | 9. Delete after confirm → list; cancel keeps | `GD` → "deletes after confirmation and opens the list"; "keeps the grapheme when the deletion is cancelled" | `GraphemeForm.tsx` | ✅ Pass |
| US2 | 10. In use → 409 message, stays | `GD` → "shows the \"in use\" message (409) when a word uses its sounds, and keeps it" | `GraphemeForm.tsx` | ✅ Pass |
| US2 | 11. Image upload, preview, replace, remove | `GI` → "uploads an image and previews it"; "replaces the image, asking for it at the grapheme's new version"; "removes the image after confirmation" | `GraphemeImage.tsx`, `media-file.tsx` | ✅ Pass |
| US2 | 12. Wrong type / over 5 MB refused; server 413/415 shown | `GI` → "refuses a file of another type or over 5 MB before uploading"; "shows the server's refusal (413, 415)"; `media.spec.ts` (all) | `media.ts`, `media-file.tsx` | ✅ Pass |
| US2 | 13. Contributors read-only | `GD` → "is read-only for contributors"; `GI` → "shows the image read-only to contributors" | `GraphemeForm.tsx`, `GraphemeImage.tsx` | ✅ Pass |
| US2 | 14. Language change on a grapheme page (or new) → list | `GD` → "returns to the list when the language changes" (new and saved); `LS` → "opens the list when another language is chosen" | `current-language-context.ts` | ✅ Pass |
| US2 | 15. Unknown grapheme → not found | `GD` → "says when the grapheme does not exist" | `GraphemeDetailPage.tsx` | ✅ Pass |
| US3 | 1. Sounds listed in order with phoneme, IPA, audio state | `SS` → "lists the grapheme's sounds in order with their phoneme and audio state" | `SoundsSection.tsx` | ✅ Pass |
| US3 | 2. Add an existing phoneme the grapheme lacks | `SS` → "adds an existing phoneme the grapheme does not have yet" | `AddSoundForm.tsx` | ✅ Pass |
| US3 | 3. Create a phoneme inline (label required, IPA optional) and add it | `SS` → "creates a phoneme inline, with an optional IPA, and adds it"; "requires a label for a new phoneme" | `AddSoundForm.tsx` | ✅ Pass |
| US3 | 4. Duplicate label → conflict message | `SS` → "shows the server's conflict message for a label the language already has" | `AddSoundForm.tsx` | ✅ Pass |
| US3 | 5. Remove a sound after confirm | `SS` → "removes a sound after confirmation, and keeps it when cancelled" | `SoundsSection.tsx` | ✅ Pass |
| US3 | 6. Sound used by a word → 409, stays | `SS` → "shows the \"in use\" message (409) for a sound a word uses, and keeps it" | `SoundsSection.tsx` | ✅ Pass |
| US3 | 7. Upload audio (MP3/WAV/OGG/WebM ≤ 5 MB) | `SS` → "uploads, plays, replaces and removes a sound's audio"; "asks for the audio at a new address after each change…" | `SoundsSection.tsx` | ✅ Pass |
| US3 | 8. Play; remove after confirm | `SS` → "uploads, plays, replaces and removes a sound's audio"; `media-file.spec.tsx` → "plays existing audio…", "says when audio cannot be played", "removes the file only after confirmation" | `media-file.tsx` | ✅ Pass |
| US3 | 9. Wrong file refused before upload | `SS` → "refuses audio of another type before uploading"; `media-file.spec.tsx` → "refuses a wrong type or a file over 5 MB without uploading, and says why" | `media-file.tsx` | ✅ Pass |
| US3 | 10. Contributors can play only | `SS` → "lets contributors play audio but change nothing" | `SoundsSection.tsx` | ✅ Pass |
| US4 | 1. Words by text with `c·a·t` preview and audio state | `WL` → "lists the chosen language's words by text, with a segment preview and audio state"; "shows a word without segments"; `SG` → "previews segments joined by a middle dot" | `WordListPage.tsx`, `segments.ts` | ✅ Pass |
| US4 | 2. List follows the picker | `WL` → "follows the language picker" | `WordListPage.tsx` | ✅ Pass |
| US4 | 3. Row opens the word; "New word" for editors | `WL` → "opens a word from its row, and offers \"New word\" to editors"; "is read-only for contributors" | `WordListPage.tsx` | ✅ Pass |
| US4 | 4. Empty text → required, nothing sent | `WD` → "says the text is required and sends nothing"; `wordRules.spec.ts` | `WordForm.tsx` | ✅ Pass |
| US4 | 5. Add a sound → chip "c (/k/)"; two sounds of one grapheme distinct | `SB` → "adds sounds as chips showing grapheme and phoneme, telling two sounds of one grapheme apart"; `SG` → "offers every sound of the language…" | `SegmentBuilder.tsx` | ✅ Pass |
| US4 | 6. Move/remove with keyboard, focus kept sensibly | `SB` → "moves a segment earlier and later with the keyboard, keeping focus on the moved chip"; "removes a segment, moving focus to the next one, then to the sound picker when none are left"; `SG` → "moves a segment…", "removes a segment" | `SegmentBuilder.tsx`, `segments.ts` | ✅ Pass |
| US4 | 7. Auto-fill: greedy longest match, first sound, unmatched named | `SB` → "auto-fills from the text by greedy longest match…", "names the characters auto-fill could not match", "asks for the text before auto-filling"; `SG` → the five `autoFill` cases | `segments.ts` | ✅ Pass |
| US4 | 8. Non-blocking "doesn't spell" notice | `SB` → "notes, without blocking, when the segments don't spell the word"; `WD` → "saves a changed text and reordered segments, even when they no longer spell it"; `SG` → "compares the joined grapheme texts…" | `SegmentBuilder.tsx` | ✅ Pass |
| US4 | 9. Create with ordered segments, page opens; duplicate → conflict | `WD` → "creates a word with auto-filled segments in the chosen language and opens it"; "shows the server's conflict message for a duplicate text" | `WordForm.tsx` | ✅ Pass |
| US4 | 10. Edit text/segments and save | `WD` → "saves a changed text and reordered segments, even when they no longer spell it" | `WordForm.tsx` | ✅ Pass |
| US4 | 11. Delete after confirm → list | `WD` → "deletes after confirmation and opens the list; cancelling keeps it"; "shows a failed deletion's message and stays" | `WordForm.tsx` | ✅ Pass |
| US4 | 12. Word audio: upload, play, replace, remove, file rules | `WA` → "uploads, plays, replaces and removes the word's audio"; "refuses a wrong type or a file over 5 MB before uploading, and shows the server's refusal"; "asks for the audio at a new address after each change"; "offers no audio until the word is saved" | `WordAudio.tsx` | ✅ Pass |
| US4 | 13. Contributors read-only, audio playable | `WD` → "is read-only for contributors"; `WA` → "lets contributors play the audio but change nothing"; `SB` → "shows the segments without controls when read-only" | `WordForm.tsx`, `WordAudio.tsx` | ✅ Pass |
| US4 | 14. Language change on a word page (or new) → list | `WD` → "returns to the list when the language changes" (new and saved) | `WordDetailPage.tsx` | ✅ Pass |

Requirements without a scenario of their own:

| Requirement | Covered by | Status |
| ----------- | ---------- | ------ |
| FR-003 nav items "Graphemes", "Words" for every role | `permissions.spec.ts` → "shows User Management only to admins" (full label list); `prefetch.spec.ts` → "picks the confirmation dialog and the sections…" | ✅ Pass |
| FR-013 mock: contract rules and seed (a–z, cat/dog/map) | `lexicon.spec.ts` (18 cases: 400/403/404/409/413/415, seed, sorting, language delete guard); `db.spec.ts` → "has a lexicon seed whose references exist (spec 007)" | ✅ Pass |
| FR-013 / SC-003 HTTP: paths, methods, bodies, `language` query, multipart `file`, DTOs, envelope | `graphemes.spec.ts` (14), `phonemes.spec.ts` (4), `words.spec.ts` (8), `dto.spec.ts` → "reads graphemes, sounds, phonemes and words (spec 007)…" and 7 rejection cases, `transport.spec.ts` → "sends PUT with a multipart body (spec 007 file uploads)", `createHttpApi.spec.ts` → "covers all 70 CmsApi members: 64 requests and 6 synchronous ones, with no stubs" + one request check per member | ✅ Pass |
| FR-014 lazy sections, loading and error states, size gate | routes via `lazyPages.ts`; `GL`/`WL` → "shows a load failure in place of the table"; `startup.spec.ts` (start-up graph unchanged); `npm run size` (§6) | ✅ Pass |
| FR-015 / SC-002 axe on every new page | `a11y.spec.tsx` → `/graphemes`, `/graphemes/gr-en-c`, `/words`, `/words/wd-en-cat` × 3 roles, `/graphemes/new` and `/words/new` (editor), not-authorized at both for a contributor; "has no axe violations" in `LS`, `GL`, `GD` (×2), `GI`, `SS`, `WL`, `WD` (×2), `SB`, `WA`, `media-file.spec.tsx` | ✅ Pass |
| SC-001 a word with three segments and audio in under two minutes | Exploratory (§5): done in the browser run in seconds; timing by a person is not automated | ⏳ Manual |

### QA round 1 (2026-10-13): fixes and their tests

| Finding | Task | Covered by | Status |
| ------- | ---- | ---------- | ------ |
| WAV aliases (`audio/x-wav`, `audio/wave`, `audio/vnd.wave`) and `video/webm` refused as audio (major) | T019 | `media.spec.ts` → "accepts audio a browser labels %s (contract alias)" (×4), "does not accept the audio aliases as images"; `lexicon.spec.ts` → "accepts %s audio and stores it as %s" (×4), "still refuses video/webm as an image (415)"; `media-file.spec.tsx` → "uploads WAV a browser labels audio/x-wav (contract alias)"; `SS` → "accepts WAV a browser labels audio/x-wav, stored as audio/wav" | ✅ Pass |
| Upload answers not decoded; extra GET after uploads | T020 | `graphemes.spec.ts` → "uploads a sound's audio … reads the Sound back…", "reports a sound-audio answer that is not a Sound…"; `words.spec.ts` → "uploads audio … reads the Word back…", "reports an audio answer that is not a Word…"; `SS` → "uses the answers of uploads, removals and additions instead of reading the grapheme again (T020)"; `WA` → "uses the uploaded word the server answers, without reading it again (T020)"; `GI` → "removes the image after confirmation" | ✅ Pass |
| Auto-fill with no match wiped the segments | T021 | `SB` → "keeps the existing segments when auto-fill matches nothing (T021)" | ✅ Pass |
| A slow create opened the item after a language change | T022 | `GD`, `WD` → "stays on the new language's list when the language changes while the create is in flight (T022)" | ✅ Pass |
| Delete didn't mark the form busy; a failed add after creating a phoneme led to a 409 on retry | T023 | `GD`, `WD` → "keeps Save and Delete busy while a deletion is pending (T023)"; `SS` → "keeps a phoneme it created selected when adding it as a sound fails, so a retry works (T023)" | ✅ Pass |
| Focus lost after removals; picker error only in a tooltip; unasserted focus | T024 | `media-file.spec.tsx` → "moves focus to the Upload button after a removal (T024)"; `SS` → "removes a sound after confirmation…" (heading focus), "moves focus to the sound's Upload button after removing its audio (T024)"; `SB` → "moves focus to \"Auto-fill from text\" after removing the last chip…", "moves a segment … keeping focus on the moved chip" (now also on the immovable button); `LS` → "says when the languages cannot be loaded, and retries" | ✅ Pass |
| 5 oxlint warnings | T025 | `npm run lint`: 0 warnings; `LS` provider tests (refresh, failed refresh, retry) unchanged and passing | ✅ Pass |
| No retry on load errors; a graphemes failure hid the word | T026 | `load-failure.spec.tsx`; `GD` → "offers to try again when the grapheme fails to load (T026)"; `SS` → "offers to try again when the phonemes fail to load (T026)"; `WD` → "offers to try again when the word fails to load (T026)", "freezes only the segments when the language's graphemes fail to load, and unfreezes them after a retry (T030)" (replaced T026's read-only test, see QA round 2) | ✅ Pass |
| No test for renaming a word onto an existing one | T027 | `WD` → "shows the server's conflict message when renaming onto an existing word, and keeps the word (T027)" | ✅ Pass |

### QA round 2 (2026-10-13): follow-ups and their tests

| Finding | Task | Covered by | Status |
| ------- | ---- | ---------- | ------ |
| Stale state: a slow upload or removal undid a change made meanwhile (T020 regression) | T029 | `SS` → "keeps a sound added while another sound's audio upload was in flight (T029)", "keeps a sound added while an image removal was in flight (T029)"; `WA` → "keeps a rename saved while the audio upload was in flight (T029)", "keeps a rename saved while the audio removal was in flight (T029)" | ✅ Pass |
| A graphemes failure froze the whole saved word | T030 | `WD` → "freezes only the segments when the language's graphemes fail to load, and unfreezes them after a retry (T030)" | ✅ Pass |
| No test for `/words/new` when the graphemes fail | T031 | `WD` → "is read-only until a retry loads the graphemes when they fail (T031)" | ✅ Pass |

### After the real API and final QA (2026-10-13)

| Change | Task | Covered by | Status |
| ------ | ---- | ---------- | ------ |
| `audio/mp3` accepted as audio, stored as `audio/mpeg` (contract update) | T033 | `media.spec.ts` → "accepts audio a browser labels %s (contract alias)" (`audio/mp3`); `lexicon.spec.ts` → "accepts %s audio and stores it as %s" (`audio/mp3`); `media-file.spec.tsx` (picker `accept`) | ✅ Pass |
| A 400 whose message is the generic "Request validation failed" now names the field from `details[0]`, **on every endpoint** (shared transport) | T034 | `transport.spec.ts` → "adds the first validation detail to a generic 400, naming the field (spec 007, T034)", "keeps a specific 400 message as it is when its detail only repeats it (spec 007, T034)" | ✅ Pass |
| Mock lists for an unknown language answer `[]`, as the real API does | T035 | `lexicon.spec.ts` → "lists nothing for an unknown language, as the real API does (T035)" | ✅ Pass |
| The picker kept a language deleted on `/languages` until the next navigation | T036 | `LanguagesPage.spec.tsx` → "drops a deleted language from the picker at once, without a navigation", "falls back to English when the chosen language is deleted", "shows an added or renamed language in the picker" | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| No languages at all | `LS` → "says when there are no languages"; `GL` → "points to Languages when there are no languages" | ✅ |
| Language with no graphemes / no words | `GL` → "says when the language has no graphemes yet"; `WL` → "follows the language picker" | ✅ |
| Graphemes without sounds (builder and auto-fill) | `SB` → "says when the language's graphemes have no sounds"; `SG` → "skips graphemes without sounds…", "finds nothing without graphemes" | ✅ |
| Spaces and astral characters in auto-fill | `SG` → "ignores spaces and keeps characters outside the basic plane whole" | ✅ |
| Repeated sounds in a word (`d·a·d`) | `SegmentBuilder.tsx` keys chips by position; `SG` list edits use indexes | ✅ |
| Upload in progress / failed upload keeps the previous file | `media-file.spec.tsx` → "shows that an upload is in progress"; `GI` → "shows the server's refusal (413, 415)" | ✅ |
| Replaced file not served from cache | `GI` → "replaces the image, asking for it at the grapheme's new version"; `SS`/`WA` → "asks for the audio at a new address after each change" | ✅ |
| Language added elsewhere appears in the picker | `LS` → "picks up a language added elsewhere at the next navigation" | ✅ |
| Language refresh fails after navigation | `LS` → "keeps the last list when a refresh fails" | ✅ |
| Contract answer of unexpected shape | `graphemes.spec.ts` → "reports a grapheme of the wrong shape…"; `words.spec.ts` → "reports a segment without its grapheme text…" | ✅ |
| Upload answers decoded (`Sound`, `Word`) | `graphemes.spec.ts`, `words.spec.ts` (updated in T020) | ✅ |
| Deleting a language with graphemes/phonemes/words (mock) | `lexicon.spec.ts` → "cannot be deleted (409)" | ✅ |

## 5. Manual & Exploratory Checklist

Browser run (Edge headless, mock-mode production build, `vite preview`), 2026-10-13:

- [x] Sign in as user; the header picker shows English (en)
- [x] Graphemes lists 26 rows; grapheme "c": image uploaded and previewed; phoneme /s/ [s] created inline and added
- [x] A real WAV uploaded to a sound and played (`play()` resolved, no error toast)
- [x] `/words/new`: "chat" auto-filled 4 segments (the seed has no "ch"); a keyboard Enter on "Move … later" kept
      focus on the moved chip; the spelling note showed; the word was created and its audio uploaded and played
- [x] Picking Swahili on a word page returned to `/words`; after a reload the picker still showed sw
- [x] Phone width (390 px): header, picker and table lay out without horizontal scrolling
- [x] No page errors or console errors during the run
- [x] Re-run after the QA round 1 fixes (at T027): every step above passed again
- [ ] Screen reader pass (NVDA / VoiceOver) over the segment builder's chip names and status messages
- [ ] Dark mode visual check of the chips and the spelling note
- [ ] Firefox and Safari: audio playback of `data:` URLs (mock) and of the authenticated GET routes (real API)
- [ ] Against the real API once feature 009 is deployed: every contract request, file serving and cache behavior

## 6. Results

### Latest `npm run verify` (at T036, `3f6059f`)

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, 0 errors, 0 warnings (T025) |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 1872/1872 tests, 110 suites |  |
| build       | ✅      | 51 chunks |
| size        | ✅ 134.70 kB initial JS (budget 150 kB) | was 134.49 kB before the feature; the sections are lazy chunks |

### Coverage (`npm run test:coverage`)

| Scope                                         | Statements | Branches | Functions | Lines |
| --------------------------------------------- | ---------- | -------- | --------- | ----- |
| `src/features/current-language/components/`   | 92.59%     | 85.71%   | 100%      | 93.05% |
| `src/features/current-language/model/`        | 100%       | 100%     | 100%      | 100%  |
| `src/features/graphemes/components/`          | 98.39%     | 95.23%   | 98.11%    | 99.38% |
| `src/features/graphemes/model/`               | 100%       | 100%     | 100%      | 100%  |
| `src/features/words/components/`              | 97.7%      | 96.2%    | 100%      | 98.67% |
| `src/features/words/model/`                   | 100%       | 94.11%   | 100%      | 100%  |
| `src/shared/api/mock/lexicon.ts`              | 96.29%     | 79.68%   | 98.44%    | 97.89% |
| `src/shared/api/http/graphemes.ts`            | 100%       | 91.66%   | 100%      | 100%  |
| `src/shared/api/http/words.ts`                | 100%       | 75%      | 100%      | 100%  |
| `src/shared/lib/media.ts`                     | 100%       | 100%     | 100%      | 100%  |
| `src/shared/ui/media-file.tsx`                | 92.45%     | 88.09%   | 100%      | 97.82% |
| `src/shared/ui/load-failure.tsx`              | 100%       | 100%     | 100%      | 100%  |
| All files                                     | 95.4%      | 87.86%   | 97.21%    | 97.19% |

The features' `index.ts` files show 0%: they are re-exports loaded only by the lazy routes, and the specs import the
components directly.

## 7. Known Gaps & Risks

- **No live backend**: the HTTP client matches the contract against a fake server only. The contract update settled
  the earlier open points: file GETs send `Cache-Control: private, no-cache` and ignore the client's `?v=`; the upload
  answers are `Grapheme`, `Sound` and `Word`, and `PATCH /api/phonemes/:id` answers `Phoneme` (decoded since T020).
- **Cross-origin files**: like content icons, images and audio load from the API's GET routes with the session
  cookie. If the API is served from another site than the CMS, third-party-cookie rules may block them; same-site
  hosting (as today's dev proxy) avoids it.
- **Browser file types**: WAV labelled `audio/x-wav`, `audio/wave` or `audio/vnd.wave` and WebM labelled `video/webm` are
  accepted as audio since T019, and MP3 labelled `audio/mp3` since T033 (contract updates).
- The picker's language list refreshes after each navigation (one extra `GET /api/languages` per navigation) and after
  a language is added, renamed or deleted (T036).
- **Error text on every endpoint**: since T034, any 400 whose message only says "Request validation failed" shows its
  first detail ("text: Too big: …"); before, it showed only that generic sentence. This changes messages outside
  spec 007 too (languages, manifests, users, tokens), for the better; no test elsewhere depended on the old text.
- `LanguageForm.spec.tsx` "adds a language from /languages/new" was flaky under `npm run verify` before this feature;
  T017 fixed the race in the test.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-13 | QA rounds 1 and 2 fixed (T018–T031); real-API and final QA follow-ups (T033–T036) |
| Reviewer  |      |      |          |
