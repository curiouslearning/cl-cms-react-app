# Test Plan: CMS Pickers in the Content Form

**Feature**: `specs/009-cms-pickers/` | **Branch**: `009-cms-pickers` (from `008-app-management` at ccc4595) | **Date**: 2026-10-14
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (updated for QA rounds 1 and 2)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: grapheme and word pickers for string fields annotated with `x-cms-source` (free text, groups, "Not in CMS",
  language changes, no auto-fill), loaded once per language for the whole form; the no-language and load-failure notes.
- US2: audio pickers (sound and word recordings, the public link written, the recording named under the field,
  previews from the list and the field's Play button).
- US3: contributors' read-only view.
- `x-cms-source` known to both Ajv validators of the editor (FR-008).
- `publicAudioUrl` on `Sound`/`Word` in the types, the HTTP decoders (tolerated when absent) and the mock (FR-009).
- The mock seed re-synced to FTM content schema 2.1.0 (T012).
- Responsiveness with a full FTM document (FR-010, SC-003).

### Out of scope

- The API (cl-cms-express-api 011) itself: this project's specs check `publicAudioUrl` against the fake server and the
  mock only. The live end-to-end run against API 011 and the game was QA's (§6, QA round 1).
- The game's playback of the CMS's public audio links (ftm-cms): the CMS only writes the link; QA's live run covered it.
- Playback itself: `HTMLMediaElement.play` is stubbed in jsdom; real playback is in the manual checklist.

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event       | `src/features/apps/editor/*.spec.tsx`, `src/features/apps/components/ContentFormPage.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/apps/model/cmsSources.spec.ts`     |
| API layer                  | Jest + `fakeFetch` contract fixtures; the mock  | `src/shared/api/http/*.spec.ts`, `src/shared/api/mock/lexicon.spec.ts` |
| Accessibility              | `jest-axe` (closed field, open list checked on its own popup) | `CmsPickerWidget.spec.tsx`, `cmsOptions.spec.tsx` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build + size gate               | `npm run build`, `npm run size`                  |
| Manual / exploratory       | Browser + assistive tech (see §5)               | n/a                                              |

**Environments**: Node 22, jsdom (automated); headless Edge on a mock build (T014, the list's placement and a whole-page
axe 4.12 check); QA round 1: headless Edge against cl-cms-express-api 011 and the game (§6).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1. A "grapheme" field offers the language's graphemes; label and help from the schema | `CmsPickerWidget.spec.tsx` → "labels the picker with the schema’s title, its help being the description (scenario 1)", "offers the content language’s graphemes (scenario 1)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 2. Both sources: two labelled groups | `CmsPickerWidget.spec.tsx` → "shows graphemes and words in two labelled groups for a field that takes both (scenario 2)"; `cmsSources.spec.ts` → "puts both in two groups, …" | `CmsPickerWidget.tsx`, `cmsSources.ts` | ✅ Pass |
| US1 | 3. Typing narrows the list on the shown labels (case-insensitive; never an audio link); choose by mouse or arrows + Enter | `CmsPickerWidget.spec.tsx` → "narrows the list while typing, ignoring case, and writes the option chosen with the mouse (scenario 3)", "chooses with the arrow keys and Enter (scenario 3, FR-011)", "narrows the list on the recordings’ labels, not their links (scenario 3, QA round 1)"; `cmsSources.spec.ts` → "keeps options whose label contains the text, ignoring case", "narrows an audio list by its labels, never by the links: typing "b" keeps the b options only" (realistic UUID links on localhost:3000) | `CmsPickerWidget.tsx`, `cmsSources.ts` | ✅ Pass |
| US1 | 4. Free text kept, "Not in CMS" shown, saving not blocked | `CmsPickerWidget.spec.tsx` → "keeps typed text that isn’t an option and flags it "Not in CMS" (scenario 4)"; `ContentFormPage.spec.tsx` → "re-checks the pickers against a newly chosen language, keeps the values, and saves despite "Not in CMS" (scenarios 4, 6)" | `CmsPickerWidget.tsx`, `ContentFormPage.tsx` | ✅ Pass |
| US1 | 5. No hint for an option or an empty value | `CmsPickerWidget.spec.tsx` → "shows no hint for a CMS value or an empty field (scenario 5)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 6. Language change: new options, values kept, hints re-evaluated | `CmsPickerWidget.spec.tsx` → "re-checks the values against a newly chosen language, keeping them (scenario 6)"; `cmsOptions.spec.tsx` → "reloads when the language changes, and reuses a language chosen again (scenarios 6, 7)"; `ContentFormPage.spec.tsx` → "re-checks the pickers … (scenarios 4, 6)" | `cmsOptions.tsx`, `ContentFormPage.tsx` | ✅ Pass |
| US1 | 7. At most one request per list and language, reused | `cmsOptions.spec.tsx` → "loads the language’s graphemes and words once, however many fields use them (scenario 7, SC-002)", "reloads when the language changes, … (scenarios 6, 7)"; `DocumentForm.spec.tsx` → "loads the lists once and hands every picker the same options, with 150 / 600 levels" | `cmsOptions.tsx` | ✅ Pass |
| US1 | 8. No auto-fill | `CmsPickerWidget.spec.tsx` → "changes only the field that was picked: no auto-fill (scenario 8)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 9. Annotated schema: Form tab available, validation unchanged | `schemaTools.spec.ts` → "compiles an annotated schema in the browser check and checks documents exactly as without it", "accepts unknown annotation values and never validates with them", "keeps the keyword in the form schema, and rjsf’s validator renders with it"; `ContentFormPage.spec.tsx` (the seeded 2.1.0 schema opens on the Form tab in every case), "shows a server 422 problem on a picker field, which is marked invalid (scenario 9, QA round 1)" | `schemaTools.ts`, `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 10. No language: plain behaviour, no hints, a note | `cmsOptions.spec.tsx` → "says to choose the content language first, and requests nothing (scenario 10)"; `CmsPickerWidget.spec.tsx` → "drops the hints while no content language is chosen (scenario 10)" | `cmsOptions.tsx`, `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 11. Load failure: note with Retry, free text, no hints | `cmsOptions.spec.tsx` → "says when the lists can’t be loaded and loads them again on Retry (scenario 11)"; `cmsOptions.spec.tsx` → "reports a failed graphemes list even when the words list loads, and Retry loads both (QA round 1)"; `CmsPickerWidget.spec.tsx` → "shows no hint before the options have loaded", "shows no hint when the graphemes can’t be loaded, even though the words loaded (scenario 11, QA round 1)" | `cmsOptions.tsx` | ✅ Pass |
| US2 | 12. Audio options: sounds and words with a recording, grouped | `CmsPickerWidget.spec.tsx` → "offers each grapheme sound and word with a recording, in two groups (scenario 12)"; `cmsSources.spec.ts` → "offers each sound and word with a public recording for "audio", with a CMS preview address (scenario 12)", "leaves out a recording without a public link …" | `CmsPickerWidget.tsx`, `cmsSources.ts` | ✅ Pass |
| US2 | 13. Choosing writes the public link; the field names the recording | `CmsPickerWidget.spec.tsx` → "writes the chosen recording’s public link and says which recording it is (scenario 13)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US2 | 14. An option plays from the list without being chosen | `CmsPickerWidget.spec.tsx` → "plays an option from the open list without choosing it (scenario 14)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US2 | 15. Play button (keyboard or mouse); failure is said | `CmsPickerWidget.spec.tsx` → "plays the field’s recording with its Play button, from the keyboard (scenario 15)", "says when the recording can’t be played (scenario 15)", "disables Play while the field is empty" | `CmsPickerWidget.tsx` | ✅ Pass |
| US2 | 16. A recording not of the language: "Not in CMS", not blocked | `CmsPickerWidget.spec.tsx` → "flags a recording that isn’t one of the language’s, and plays the value itself (scenario 16)"; `ContentFormPage.spec.tsx` → "re-checks the pickers … (scenarios 4, 6)" (the seeded legacy recording) | `CmsPickerWidget.tsx` | ✅ Pass |
| US3 | 17. Contributors: read-only text, no list/hint/play, nothing requested | `CmsPickerWidget.spec.tsx` → "shows annotated values as read-only text: no list, no hint, nothing requested (scenario 17)"; `cmsOptions.spec.tsx` → "requests nothing for a read-only editor: contributors get plain values (scenario 17)"; `ContentFormPage.spec.tsx` → "shows contributors plain read-only values and loads nothing from the CMS (scenario 17)" | `CmsPickerWidget.tsx`, `cmsOptions.tsx` | ✅ Pass |
| — | FR-008 validators | see scenario 9 | `schemaTools.ts` | ✅ Pass |
| — | FR-009 `publicAudioUrl` | `dto.spec.ts` → "reads graphemes, sounds, phonemes and words (spec 007), …", "reads a missing publicAudioUrl as null while the API catches up (spec 009, research R4)", "rejects a sound / word whose public audio link is not text"; `graphemes.spec.ts`, `words.spec.ts` (decoded shapes); `lexicon.spec.ts` → "gives a sound with audio its public audio link, on the configured API base (spec 009, research R4)", "gives a word with audio its public audio link, resolved against the CMS origin by default (spec 009)" | `dto.ts`, `lexicon.ts` | ✅ Pass |
| — | FR-010 / SC-003 responsiveness | `DocumentForm.spec.tsx` → "loads the lists once and hands every picker the same options, with 150 levels" / "… with 600 levels" (60 s limit as spec 008), plus spec 008's 150/600-level cases unchanged | `DocumentForm.tsx`, `cmsOptions.tsx` | ✅ Pass |
| — | FR-011 accessibility (the open list inside the page's landmarks) | `CmsPickerWidget.spec.tsx` → both "has no axe violations, …" cases (whole page, list open, `region` enabled), the keyboard cases; `ContentFormPage.spec.tsx` → "passes axe on the whole page with a picker’s list open, the list inside the page’s landmarks (FR-011, QA round 1)" (the app shell, `region` enabled); `cmsOptions.spec.tsx` (axe on the failure note); headless Edge + axe 4.12 on the whole page (T014, research R3); `DocumentForm.spec.tsx` → "gives every element on the page its own id, and every label one field", "gives each level’s inputs and pickers their own accessible name", "marks Level 2’s field for a server problem in Level 2, not Level 1’s" (T017); `formSettings.spec.ts` (`itemIdPrefix`) | `CmsPickerWidget.tsx`, `CollectionField.tsx`, `formSettings.ts` | ✅ Pass |
| — | SC-001 pick without typing the whole value | Covered by scenarios 3 and 13 (a few characters, then choose) | — | ✅ Pass |
| — | SC-005 start-up budget | `npm run size`: 135.78 kB initial JS (150 kB budget) | — | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Exact matching: `C` or ` sh` is not a grapheme | `cmsSources.spec.ts` → "finds a value exactly: case and spaces count (edge case)"; `CmsPickerWidget.spec.tsx` (scenario 4 case) | ✅ |
| A text in both groups | `cmsSources.spec.ts` → "puts both in two groups, a text in both groups appearing in each …" | ✅ |
| A grapheme with several sounds | `cmsSources.spec.ts` → "offers each sound and word with a public recording …" (`c — /k/`, `c — /s/`) | ✅ |
| Unknown or non-string annotation values; fields without one | `cmsSources.spec.ts` → "ignores unknown values, …"; `CmsPickerWidget.spec.tsx` → "leaves plain string fields, and fields with only unknown sources, as text fields …" | ✅ |
| Schema without annotations requests nothing; only needed lists requested | `cmsOptions.spec.tsx` → "requests nothing for a schema without annotations", "requests only the lists the annotations need" | ✅ |
| A late answer for a language no longer chosen | `cmsOptions.spec.tsx` → "uses only the current language’s answer when an older one arrives late (edge case)" | ✅ |
| A language chosen again while its first load is pending (one request) | `cmsOptions.spec.tsx` → "uses a language’s pending first load when it is chosen again meanwhile (QA round 1)" | ✅ |
| Graphemes fail, words load | `cmsOptions.spec.tsx` → "reports a failed graphemes list even when the words list loads, …"; `CmsPickerWidget.spec.tsx` → "shows no hint when the graphemes can’t be loaded, …" | ✅ |
| Typing a letter that every audio link contains (hex ids, "public", the host) | `cmsSources.spec.ts` → "narrows an audio list by its labels, never by the links: …"; `CmsPickerWidget.spec.tsx` → "narrows the list on the recordings’ labels, …" | ✅ |
| The open list near the bottom of the window, inside open levels and puzzles | Headless Edge (T014): not clipped, flips above the field | ✅ |
| API without `publicAudioUrl` | `dto.spec.ts` → "reads a missing publicAudioUrl as null …"; `cmsSources.spec.ts` → "leaves out a recording without a public link …" | ✅ |
| Malformed `publicAudioUrl` | `dto.spec.ts` → "rejects a sound / word whose public audio link is not text" | ✅ |
| Cyclic schema objects | `cmsSources.spec.ts` → "is empty for a schema without annotations, and survives cycles" | ✅ |
| Seed schema is the released 2.1.0 byte for byte | sha256 of the committed fixture = f149c308…9946ce (T012) | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard only: open a level and puzzle, pick a stone letter with arrows + Enter, Escape closes the list, Tab
      reaches **Play Prompt recording**.
- [ ] Screen reader (NVDA): the picker announces its label, help and "Not in CMS"; group names are read in the list.
- [ ] Real playback in Edge/Chrome: an option's play icon and the Play button (mock mode: upload a recording first).
- [ ] Light and dark themes: the group headers and hints keep contrast (theme colors only).
- [x] Against the real API 011 and the game: covered by QA round 1's live end-to-end run (see QA's report).
- [x] A full FTM language in the browser: typing stays fluid (QA round 1 timings, §6).
- [x] The open list isn't clipped near the bottom of the window or inside open levels (T014, headless Edge).

## 6. Results

### Latest `npm run verify`

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | 0 errors |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 2392/2392 (134 suites) | |
| build       | ✅      | editor chunk 174.0 kB gzip (lazy; was 163.4 kB) |
| size        | ✅ 135.77 kB initial JS | budget 150 kB; chunk graph sound |

### QA round 1 (independent QA agent, 2026-10-14)

- **Verdict**: passed with issues; one major and one minor defect, plus missing coverage, all fixed as new tasks:
  - T013 (major): the audio list matched typed text inside the public links (hex ids, "public", "graphemes", "audio",
    the host), so typing `b` kept nearly every option. It now matches the shown labels only.
  - T014 (minor, accessibility): the open list was portalled outside the page's landmarks (axe 4.12 `region`,
    moderate, on the prompt text and prompt recording lists). It now renders in place (`disablePortal`), checked in
    headless Edge (research R3).
  - T015: tests for a server 422 on a picker field, a language chosen again while its first load is pending, and a
    failed graphemes list with a loaded words list.
- **Live end-to-end run** (QA): the CMS against cl-cms-express-api 011 and the game (ftm-cms). Its findings are the
  issues above; the run's step-by-step record is in QA's round 1 report, not reproduced here.
- **Real-browser timings** (QA, headless Edge, a full FTM document, 10 keystrokes per field):

  | Field | Per keystroke vs spec 008 | Worst keystroke |
  | ----- | ------------------------- | --------------- |
  | Picker fields (stone text, prompt text, prompt recording) | about +0–40% (+3–9 ms) | 96 ms (spec 008: 56 ms) |
  | Plain fields | unchanged | unchanged |

### QA round 2 (independent QA agent, 2026-10-14)

- **Verdict**: passed, with one real accessibility bug inherited from spec 008 and made worse by the pickers: ids
  shared between per-item forms (fixed in T017, §7).

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 95.82% | 88.76% | 97.47% | 97.50% |
| `src/features/apps/editor/` | 94.75% | 84.81% | 96.18% | 97.75% |
| `src/features/apps/model/` | 98.84% | 95.08% | 100% | 98.59% |
| `editor/CmsPickerWidget.tsx` | 98.18% | 93.54% | 100% | 100% |
| `editor/cmsOptions.tsx` | 95.74% | 91.42% | 100% | 94.87% |
| `editor/cmsOptionsContext.ts` | 100% | 100% | 100% | 100% |
| `model/cmsSources.ts` | 96.66% | 93.33% | 100% | 95.83% |
| `shared/api/http/dto.ts` | 100% | 100% | 100% | 100% |
| `shared/api/mock/lexicon.ts` | 96.03% | 79.54% | 98.47% | 97.94% |

Uncovered lines in the new files are the exhaustiveness `never` branches and the stringification of non-string values
in `asText`.

## 7. Known Gaps & Risks

- **`publicAudioUrl` is tolerated when absent** (research R4): the contract makes it required, and the frontend is
  lenient on purpose while API deployments catch up (an API without it gives audio pickers with no options).
  **Follow-up**: make the decoder require the field once cl-cms-express-api 011 is deployed everywhere the CMS
  points.
- **Previewing an option in the open list is mouse-only** (research R5): an ARIA option may not contain a button.
  Keyboard and screen-reader users choose, then use the field's Play button.
- **Per-keystroke cost** grows with the pickers mounted in the opened level: in jsdom 7.4 s vs 5.1 s for 4 characters
  with 16 stones open (research R2); in a real browser +3–9 ms per keystroke, worst 96 ms vs 56 ms on spec 008 (QA
  round 1). It doesn't grow with the document.
- **Fixed in T017 (QA round 2), inherited from spec 008**: every per-item rjsf form used the same `root_…` ids, so with
  two levels or puzzles open, labels, `aria-describedby`, error ids and the pickers' hint ids pointed at the first
  item's elements and the second item's fields had no accessible name (WCAG 1.3.1, 4.1.2). axe 4.12 misses this (its
  duplicate-id rules are deprecated). Each item's form now has its own id prefix from its path (`root_Levels_1`); the
  specs check that every id on the page is unique, every label names one field and each field has its own name, and
  QA's repro in headless Edge now shows no duplicate ids and one label per input.
- **False positives from axe-core 3.5.6** (the project's top-level copy; the specs use jest-axe's 4.12):
  `aria-required-children` on MUI's selects and `scrollable-region-focusable` on the picker's listbox follow the ARIA
  1.1 combobox model, where focus stays on the input and the listbox is driven by `aria-activedescendant`; axe 4.12
  reports neither.
- In mock mode the seed has no recordings, and the public links point at `VITE_API_BASE_URL` (no server behind them).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-14 | Ready for QA (round 3: T017) |
| Reviewer  |      |      |          |
