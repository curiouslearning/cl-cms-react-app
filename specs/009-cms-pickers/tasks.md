---
description: "Task list for CMS Pickers in the Content Form"
---

# Tasks: CMS Pickers in the Content Form

**Input**: Design documents from `specs/009-cms-pickers/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/app-management-contract.md](./contracts/app-management-contract.md) (§5)

**Tests**: required by Constitution III. Each task writes its colocated `*.spec.ts(x)` cases first (named after the
acceptance scenarios), runs them red, then implements. Test and code ship in the same commit, so every commit passes
`npm run verify`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task serves (US1–US3)

---

## Phase 1: Foundational (blocks every story)

- [X] T001 [P] Validators know `x-cms-source` (research R6): register `{ keyword: 'x-cms-source' }` on both Ajv
  instances in `src/features/apps/editor/schemaTools.ts`; add the test schema `src/test/ftmSchemaWithSources.ts`
  (research R7). Spec: `schemaTools.spec.ts` (an annotated schema compiles in the browser check and checks a document
  exactly as the unannotated one; rjsf's validator and `formSchema` keep the keyword; unknown annotation values are
  accepted). (FR-008, US1 scenario 9)
- [X] T002 [P] `publicAudioUrl` on `Sound` and `Word` (research R4): `types.ts`; tolerant decoders in `http/dto.ts`
  (absent → `null`; a present non-string, non-null value fails); the mock's links in `mock/lexicon.ts` (built from the
  API base like the content `publicUrl`; `null` without audio); `src/test/contractFixtures.ts`. Specs: `dto.spec.ts`,
  `graphemes.spec.ts`, `words.spec.ts`, `mock/lexicon.spec.ts`. (FR-009)
- [X] T003 The picker model `src/features/apps/model/cmsSources.ts` (data-model): `cmsSourcesOf`, `sourcesUsedBy`,
  `buildCatalog` (options per source combination built once, `find`), `matchOptions`. Spec: `cmsSources.spec.ts`
  (string and array annotations, unknown values ignored, groups and labels, audio only with a public link, a grapheme
  with several sounds, a text in two groups, the same array for the same sources, exact matching, case-insensitive
  filtering). (FR-002, FR-003, FR-004, edge cases)

## Phase 2: User Story 1 - Pick letters and words from the CMS (P1)

- [X] T004 [US1] Options provider `src/features/apps/editor/cmsOptions.tsx` (research R2, R8): loads graphemes/words
  for the content language once per language, only the lists the schema's annotations need, ignores stale responses,
  Retry after a failure; `DocumentEditor` gets `langCode`, wraps the Form tab in the provider and shows the
  no-language and failure notes; `ContentFormPage` passes its language. Spec: `cmsOptions.spec.tsx` (one request per
  language however many consumers, reuse when chosen again, reload on change, stale answer ignored, nothing requested
  without annotations, no-language and error states, Retry). (FR-005, US1 scenarios 7, 10, 11)
- [X] T005 [US1] The picker widget `src/features/apps/editor/CmsPickerWidget.tsx` for `grapheme`/`word` (research R1,
  R3), registered as rjsf's `TextWidget` in `formSettings.ts` and passed by `DocumentForm` and `CollectionField`.
  Specs: `CmsPickerWidget.spec.tsx` (label and help from the schema, options, two groups, filtering, choose by mouse
  and by keyboard, free text, "Not in CMS" shown and not shown, no hint while loading, other fields unchanged, plain
  string fields unchanged, axe closed and open); `ContentFormPage.spec.tsx` (changing the content language reloads the
  options, keeps the values and updates the hints; saving with a "Not in CMS" value is not blocked). (FR-001, FR-002,
  FR-004, FR-005, FR-006, FR-011, US1 scenarios 1–6, 8)
- [X] T006 [US1] Performance with pickers: `DocumentForm.spec.tsx` cases with the annotated schema and a 150- and a
  600-level document: open a level and a puzzle, type in a stone picker; one graphemes and one words request in all;
  every opened field gets the same options array. (FR-010, SC-002, SC-003)

## Phase 3: User Story 2 - Pick a recording from the CMS (P1)

- [X] T007 [US2] Audio pickers in `CmsPickerWidget.tsx` (research R3, R5): grouped sound and word options, the value
  is the public link, the matching recording's label under the field, a decorative play icon per option (plays, does
  not choose), a "Play <label>" button for the current value (CMS preview address for an option, else the value), and
  a message when playing fails. Spec: `CmsPickerWidget.spec.tsx`. (FR-003, FR-004, FR-011, US2 scenarios 12–16)

## Phase 4: User Story 3 - Contributors see values, not pickers (P2)

- [X] T008 [US3] Read-only: annotated fields render as the plain read-only text field, and the provider requests
  nothing when the editor is read-only. Specs: `CmsPickerWidget.spec.tsx`, `cmsOptions.spec.tsx`. (FR-007, US3
  scenario 17)

## Phase 5: Polish

- [X] T009 README: the pickers in the Apps section (annotations, free text and the hint, audio links, mock mode).
- [X] T010 Update `CHANGELOG.md` under `[Unreleased]` (Added: CMS pickers; Changed: `publicAudioUrl`), linking the
  spec folder.
- [X] T011 Generate `specs/009-cms-pickers/test-plan.md` from `.specify/templates/test-plan-template.md` (traceability
  for every scenario, coverage, the latest `npm run verify`).

## Phase 6: Follow-ups

- [X] T012 Re-sync the mock seed schema to FTM content schema 2.1.0 (ftm-cms commit 702627c9, sha256 of the LF bytes
  f149c308…9946ce, no `$id`): the seed fixture `src/shared/api/mock/fixtures/ftm-content-schema.json` is a byte-exact
  copy (the three `x-cms-source` annotations of contract §5 and the longer `audioUrl` description); the seeded app is on
  2.1.0; `src/test/ftmSchemaWithSources.ts` now re-exports the fixture (research R7) and gives `withoutSources` for the
  "checks exactly as without it" case; the contract is re-copied (its §2 reference line changed). Specs:
  `schemaTools.spec.ts`, `AppDetailPage.spec.tsx`, `AppFormPage.spec.tsx`. Taken after T003, before T004.

## Phase 7: QA round 1

- [X] T013 Fix T003/T007: the list narrows on what it shows: an option matches when its **label** contains the typed
  text (an audio option's public link is never matched; graphemes and words have label = value). Specs:
  `cmsSources.spec.ts` with realistic links (`http://localhost:3000/api/public/graphemes/<uuid>/sounds/<uuid>/audio`):
  typing `b` keeps only the b options; `CmsPickerWidget.spec.tsx` audio list narrowed by typing. (US1 scenario 3)
- [X] T014 Fix T005/T007: the open list stays inside the page's landmarks (`disablePortal`, after checking in a real
  browser that it isn't clipped inside open levels, puzzles and the scrolling page; otherwise keep the portal and
  record why). Specs: `CmsPickerWidget.spec.tsx` and `ContentFormPage.spec.tsx` full-page axe with a list open and
  `region` enabled. (FR-011)
- [X] T015 Fix T004/T005 coverage: a server 422 problem shows on a picker field (`aria-invalid` and the message; US1
  scenario 9); choosing a language again while its first load is still pending uses that load; the graphemes list
  failing while the words list succeeds shows the failure note and no hints. Specs: `ContentFormPage.spec.tsx`,
  `cmsOptions.spec.tsx`.
- [X] T016 Bring `test-plan.md` up to date with QA round 1: the live end-to-end run (API 011 and the game), the
  real-browser timings, the new rows, the latest `verify` and coverage; the tolerant `publicAudioUrl` decoder as a
  known gap (make it required once API 011 is deployed); `CHANGELOG.md` unchanged in substance.

## Phase 8: QA round 2

- [X] T017 Fix T005/T007 (inherited from spec 008, T010): with two levels (or puzzles) open, every per-item rjsf form
  used the same `root_…` ids, so labels, `aria-describedby`, error ids and the pickers' hint ids pointed at the first
  level's elements, and the second level's fields (pickers included) had no accessible name (WCAG 1.3.1, 4.1.2; axe
  4.12's duplicate-id rules are deprecated and miss it). Each collection item's form gets its own id prefix from its
  path (`root_Levels_3`). Specs: `DocumentForm.spec.tsx` (two levels and puzzles open: every id on the page unique,
  every `label[for]` names one element, each input and picker has its own accessible name; a 422 on Level 2 marks
  Level 2's field, not Level 1's); `test-plan.md` §7 and `CHANGELOG.md` updated. (FR-011)

## Dependencies

- T001, T002 and T003 are independent ([P]); T004 needs T003; T005 needs T001, T004; T006 needs T005; T007 needs T002,
  T005; T008 needs T005; T009–T011 last, in order.
- One commit per task, in ID order, except T012 (taken after T003, when the schema was released).
- QA round 1: T013 → T014 → T015 → T016, after T011. QA round 2: T017.
