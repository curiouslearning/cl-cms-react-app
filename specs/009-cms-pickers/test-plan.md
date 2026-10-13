# Test Plan: CMS Pickers in the Content Form

**Feature**: `specs/009-cms-pickers/` | **Branch**: `009-cms-pickers` (from `008-app-management` at ccc4595) | **Date**: 2026-10-14
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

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

- The API (cl-cms-express-api 011): the public audio routes and `publicAudioUrl` are checked against the fake server
  and the mock only; no live API was called.
- Whether the game plays the CMS's public audio links (ftm-cms): the CMS only writes the link.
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

**Environments**: Node 22, jsdom (automated); Edge/Chrome on Windows (manual, see §5).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1. A "grapheme" field offers the language's graphemes; label and help from the schema | `CmsPickerWidget.spec.tsx` → "labels the picker with the schema’s title, its help being the description (scenario 1)", "offers the content language’s graphemes (scenario 1)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 2. Both sources: two labelled groups | `CmsPickerWidget.spec.tsx` → "shows graphemes and words in two labelled groups for a field that takes both (scenario 2)"; `cmsSources.spec.ts` → "puts both in two groups, …" | `CmsPickerWidget.tsx`, `cmsSources.ts` | ✅ Pass |
| US1 | 3. Typing narrows the list (case-insensitive); choose by mouse or arrows + Enter | `CmsPickerWidget.spec.tsx` → "narrows the list while typing, ignoring case, and writes the option chosen with the mouse (scenario 3)", "chooses with the arrow keys and Enter (scenario 3, FR-011)"; `cmsSources.spec.ts` → "keeps options whose label or value contains the text, ignoring case" | `CmsPickerWidget.tsx`, `cmsSources.ts` | ✅ Pass |
| US1 | 4. Free text kept, "Not in CMS" shown, saving not blocked | `CmsPickerWidget.spec.tsx` → "keeps typed text that isn’t an option and flags it "Not in CMS" (scenario 4)"; `ContentFormPage.spec.tsx` → "re-checks the pickers against a newly chosen language, keeps the values, and saves despite "Not in CMS" (scenarios 4, 6)" | `CmsPickerWidget.tsx`, `ContentFormPage.tsx` | ✅ Pass |
| US1 | 5. No hint for an option or an empty value | `CmsPickerWidget.spec.tsx` → "shows no hint for a CMS value or an empty field (scenario 5)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 6. Language change: new options, values kept, hints re-evaluated | `CmsPickerWidget.spec.tsx` → "re-checks the values against a newly chosen language, keeping them (scenario 6)"; `cmsOptions.spec.tsx` → "reloads when the language changes, and reuses a language chosen again (scenarios 6, 7)"; `ContentFormPage.spec.tsx` → "re-checks the pickers … (scenarios 4, 6)" | `cmsOptions.tsx`, `ContentFormPage.tsx` | ✅ Pass |
| US1 | 7. At most one request per list and language, reused | `cmsOptions.spec.tsx` → "loads the language’s graphemes and words once, however many fields use them (scenario 7, SC-002)", "reloads when the language changes, … (scenarios 6, 7)"; `DocumentForm.spec.tsx` → "loads the lists once and hands every picker the same options, with 150 / 600 levels" | `cmsOptions.tsx` | ✅ Pass |
| US1 | 8. No auto-fill | `CmsPickerWidget.spec.tsx` → "changes only the field that was picked: no auto-fill (scenario 8)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 9. Annotated schema: Form tab available, validation unchanged | `schemaTools.spec.ts` → "compiles an annotated schema in the browser check and checks documents exactly as without it", "accepts unknown annotation values and never validates with them", "keeps the keyword in the form schema, and rjsf’s validator renders with it"; `ContentFormPage.spec.tsx` (the seeded 2.1.0 schema opens on the Form tab in every case) | `schemaTools.ts` | ✅ Pass |
| US1 | 10. No language: plain behaviour, no hints, a note | `cmsOptions.spec.tsx` → "says to choose the content language first, and requests nothing (scenario 10)"; `CmsPickerWidget.spec.tsx` → "drops the hints while no content language is chosen (scenario 10)" | `cmsOptions.tsx`, `CmsPickerWidget.tsx` | ✅ Pass |
| US1 | 11. Load failure: note with Retry, free text, no hints | `cmsOptions.spec.tsx` → "says when the lists can’t be loaded and loads them again on Retry (scenario 11)"; `CmsPickerWidget.spec.tsx` → "shows no hint before the options have loaded" | `cmsOptions.tsx` | ✅ Pass |
| US2 | 12. Audio options: sounds and words with a recording, grouped | `CmsPickerWidget.spec.tsx` → "offers each grapheme sound and word with a recording, in two groups (scenario 12)"; `cmsSources.spec.ts` → "offers each sound and word with a public recording for "audio", with a CMS preview address (scenario 12)", "leaves out a recording without a public link …" | `CmsPickerWidget.tsx`, `cmsSources.ts` | ✅ Pass |
| US2 | 13. Choosing writes the public link; the field names the recording | `CmsPickerWidget.spec.tsx` → "writes the chosen recording’s public link and says which recording it is (scenario 13)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US2 | 14. An option plays from the list without being chosen | `CmsPickerWidget.spec.tsx` → "plays an option from the open list without choosing it (scenario 14)" | `CmsPickerWidget.tsx` | ✅ Pass |
| US2 | 15. Play button (keyboard or mouse); failure is said | `CmsPickerWidget.spec.tsx` → "plays the field’s recording with its Play button, from the keyboard (scenario 15)", "says when the recording can’t be played (scenario 15)", "disables Play while the field is empty" | `CmsPickerWidget.tsx` | ✅ Pass |
| US2 | 16. A recording not of the language: "Not in CMS", not blocked | `CmsPickerWidget.spec.tsx` → "flags a recording that isn’t one of the language’s, and plays the value itself (scenario 16)"; `ContentFormPage.spec.tsx` → "re-checks the pickers … (scenarios 4, 6)" (the seeded legacy recording) | `CmsPickerWidget.tsx` | ✅ Pass |
| US3 | 17. Contributors: read-only text, no list/hint/play, nothing requested | `CmsPickerWidget.spec.tsx` → "shows annotated values as read-only text: no list, no hint, nothing requested (scenario 17)"; `cmsOptions.spec.tsx` → "requests nothing for a read-only editor: contributors get plain values (scenario 17)"; `ContentFormPage.spec.tsx` → "shows contributors plain read-only values and loads nothing from the CMS (scenario 17)" | `CmsPickerWidget.tsx`, `cmsOptions.tsx` | ✅ Pass |
| — | FR-008 validators | see scenario 9 | `schemaTools.ts` | ✅ Pass |
| — | FR-009 `publicAudioUrl` | `dto.spec.ts` → "reads graphemes, sounds, phonemes and words (spec 007), …", "reads a missing publicAudioUrl as null while the API catches up (spec 009, research R4)", "rejects a sound / word whose public audio link is not text"; `graphemes.spec.ts`, `words.spec.ts` (decoded shapes); `lexicon.spec.ts` → "gives a sound with audio its public audio link, on the configured API base (spec 009, research R4)", "gives a word with audio its public audio link, resolved against the CMS origin by default (spec 009)" | `dto.ts`, `lexicon.ts` | ✅ Pass |
| — | FR-010 / SC-003 responsiveness | `DocumentForm.spec.tsx` → "loads the lists once and hands every picker the same options, with 150 levels" / "… with 600 levels" (60 s limit as spec 008), plus spec 008's 150/600-level cases unchanged | `DocumentForm.tsx`, `cmsOptions.tsx` | ✅ Pass |
| — | FR-011 accessibility | `CmsPickerWidget.spec.tsx` → both "has no axe violations, …" cases, the keyboard cases; `cmsOptions.spec.tsx` (axe on the failure note) | `CmsPickerWidget.tsx` | ✅ Pass |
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
- [ ] Against the real API once 011 ships: audio options appear, the written link plays in a private window (no
      cookies), and the game plays it.
- [ ] A full FTM language in the browser: opening a level with all puzzles and stones open and typing stays fluid.

## 6. Results

### Latest `npm run verify`

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | 0 errors |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 2379/2379 (133 suites) | |
| build       | ✅      | editor chunk 174.0 kB gzip (lazy; was 163.4 kB) |
| size        | ✅ 135.78 kB initial JS | budget 150 kB; chunk graph sound |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 95.82% | 88.76% | 97.47% | 97.50% |
| `src/features/apps/editor/` | 94.75% | 84.81% | 96.18% | 97.75% |
| `src/features/apps/model/` | 98.84% | 95.16% | 100% | 98.59% |
| `editor/CmsPickerWidget.tsx` | 98.18% | 93.54% | 100% | 100% |
| `editor/cmsOptions.tsx` | 95.74% | 91.42% | 100% | 94.87% |
| `editor/cmsOptionsContext.ts` | 100% | 100% | 100% | 100% |
| `model/cmsSources.ts` | 96.66% | 93.75% | 100% | 95.83% |
| `shared/api/http/dto.ts` | 100% | 100% | 100% | 100% |
| `shared/api/mock/lexicon.ts` | 96.03% | 79.54% | 98.47% | 97.94% |

Uncovered lines in the new files are the exhaustiveness `never` branches and the stringification of non-string values
in `asText`.

## 7. Known Gaps & Risks

- **`publicAudioUrl` is tolerated when absent** (research R4) until cl-cms-express-api 011 ships; until then the audio
  pickers offer nothing against the real API. The contract says the field is required; the frontend is lenient on
  purpose.
- **Previewing an option in the open list is mouse-only** (research R5): an ARIA option may not contain a button.
  Keyboard and screen-reader users choose, then use the field's Play button.
- **Per-keystroke cost** grows with the pickers mounted in the opened level (measured in research R2: 7.4 s vs 5.1 s
  for 4 characters in jsdom with 16 stones open); it doesn't grow with the document.
- In mock mode the seed has no recordings, and the public links point at `VITE_API_BASE_URL` (no server behind them).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-14 | Ready for QA |
| Reviewer  |      |      |          |
