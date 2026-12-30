# Test Plan: Recording worklist page

**Feature**: `specs/041-recording-worklist/` | **Branch**: `41-recording-worklist` | **Date**: 2026-12-29
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run; the open checks by hand are in section 5)

## 1. Scope

### In scope

- Reading and narrowing the worklist, uploading a recording from a row, what each game needs; its client, mock and
  contract fixture.

### Out of scope

- How the API works the list out: its own scenarios (API TESTSPEC section 49).
- Slice 2 of Git Issue #41: placeholders for the items a new game needs, and recording in the browser.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event | `src/features/worklist/components/*.spec.tsx`, `src/features/library/components/LibraryPage.spec.tsx` |
| Domain logic | Jest | `src/features/worklist/model/worklistParams.spec.ts` |
| Client and mock | Jest | `src/shared/api/http/library.spec.ts`, `src/shared/api/mock/worklist.spec.ts`, `src/test/contractFixtures.spec.ts` |
| Whole app | Jest, `jest-axe` | `src/app/a11y.<role>.spec.tsx` |
| Manual | Browser and assistive technology (section 5) | n/a |

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file and test | Status |
| --- | --- | --- | --- |
| US1 | AC1 the link from the library | `LibraryPage.spec.tsx`, the link for every role | Pass |
| US1 | AC2 each row | `WorklistPage.spec.tsx` "lists the language's unrecorded items…", "says what is missing, who needs it…" | Pass |
| US1 | AC3 a draft waiting | `WorklistPage.spec.tsx` "says what is missing, who needs it and that a draft waits…" | Pass |
| US1 | AC4 the filters | `WorklistPage.spec.tsx` "filters by kind and by game…", `worklistParams.spec.ts` | Pass |
| US1 | AC5 pages of 50 | `WorklistPage.spec.tsx` "pages by 50…" | Pass |
| US1 | AC6 nothing left, no match | `WorklistPage.spec.tsx` "says when nothing is left…" | Pass |
| US1 | AC7 a failed load | `WorklistPage.spec.tsx` "offers another try after a failed load…" | Pass |
| US2 | AC1 an upload | `WorklistPage.spec.tsx` "takes the recorded word off the list…", `UploadRecordingDialog.spec.tsx` "names the item and uploads the file with its note" | Pass |
| US2 | AC2 a letter's sounds | `WorklistPage.spec.tsx` "keeps a letter listed…" | Pass |
| US2 | AC3 a refused file | `UploadRecordingDialog.spec.tsx` "sends nothing without a file…" | Pass |
| US2 | AC4 a failed upload | `UploadRecordingDialog.spec.tsx` "stays open with the reason…" | Pass |
| US2 | AC5 a contributor | `WorklistPage.spec.tsx` "tells a contributor…" | Pass |
| US3 | AC1 to AC3 the games | `WorklistPage.spec.tsx` "counts the items to record…", "says why a check could not run…", "says when no game is switched on" | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Another language while a game is in the filter | `WorklistPage.spec.tsx` "clears the filters when another language is picked…" | Pass |
| A game not switched on any more | `WorklistPage.spec.tsx` "offers another try…, and a way out…" | Pass |
| A page past the end | `WorklistPage.spec.tsx` "pages by 50…" | Pass |
| A value the page does not know in the address | `worklistParams.spec.ts` | Pass |
| A rule already met, a text too long, a picture's draft (mock) | `mock/worklist.spec.ts` | Pass |
| The count while another view loads | `WorklistPage.spec.tsx` "announces how many show…" | Pass |
| An upload from a later page, the last row of the last page | `WorklistPage.spec.tsx` "reads from the first page…", "goes from a later page…" | Pass |
| A list that cannot be read again after an upload | `WorklistPage.spec.tsx` "says so when the list cannot be read again…" | Pass |
| The item deleted meanwhile | `WorklistPage.spec.tsx` "reads the list again when the dialog is closed after a failed upload…" | Pass |
| The file or the note changed while a recording uploads | `UploadRecordingDialog.spec.tsx` "keeps the file and the note…" | Pass |
| Closing while a recording uploads | `UploadRecordingDialog.spec.tsx` "does not close while…" | Pass |

## 5. Manual & Exploratory Checklist

- [x] Sample data in a headless Chromium (Brave), 1280px and 390px wide, light and dark: the link from the library, the
  games, the list, the "Words" filter, an upload without a file (refused in words), an upload of `cat` with a note; the
  row left, focus on "To record", no wider than the screen, no console error, nothing asked of another host
- [ ] A row with a game under "Needed by" and a game's counts: seen in the specs only, as the sample data has no
  requirements list in use
- [ ] The changes after the reviews (T011 to T021) by eye: not looked at in a browser, seen in the specs only
- [ ] Keyboard only; a screen reader on the table, the dialog and the range of the pages
- [ ] Safari, Firefox and Edge
- [ ] Against a real API: an upload, a letter with two sounds, an AI client's draft

## 6. Results

Fast mode: lint, typecheck and the touched folders' tests per commit (counts in each commit's `Gates` line). The full
`npm run verify` and its counts are in the TESTSPEC, section 7.

## 7. Known Gaps & Risks

- The API must be released first: an older one has no worklist, and the page then says the list couldn't load.
- "Items not in the library" is an upper bound: two rules may ask for the same missing item.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
