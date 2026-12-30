# Test Plan: Items still to be created on the worklist

**Feature**: `specs/191-worklist-placeholders/` | **Branch**: `41-worklist-slice3` | **Date**: 2026-12-30
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run; looked at in a headless browser on the mock, section 5)

## 1. Scope

### In scope

- The lines "To be created" on the recording worklist, and the library's "Add" dialog opened from one.

### Out of scope

- How a line is worked out: the API's `recording-worklist.service.feature`. The create routes and their roles: as before.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event + `jest-axe`, on the mock API | `src/features/worklist/components/WorklistPage.spec.tsx`, `src/features/library/components/AddAssetDialog.spec.tsx` |
| Domain logic | Jest | `src/features/worklist/model/toCreate.spec.ts`, `src/shared/api/mock/worklist.spec.ts` |
| Contract | Jest on the API's schemas | `src/test/contractFixtures.spec.ts`, `src/shared/api/http/library.spec.ts` |
| Manual | A browser (section 5) | n/a |

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file and test | Status |
| --- | --- | --- | --- |
| US1 | AC1 the line in words; AC2 no link, no upload | `WorklistPage.spec.tsx` "starts with what the library does not have…", `toCreate.spec.ts` | Pass |
| US1 | AC3 the filter and the pages | `WorklistPage.spec.tsx` "shows the lines on the first page only"; mock `worklist.spec.ts` "says what the rules ask for…" | Pass |
| US1 | AC4 nothing to record, AC5 a contributor | `WorklistPage.spec.tsx` "does not say that nothing waits…" | Pass |
| US2 | AC1 the dialog, AC2 the item created and listed | `WorklistPage.spec.tsx` "creates the item with the line's tag…" | Pass |
| US2 | AC3 409 and 403 | `WorklistPage.spec.tsx` "keeps the dialog open with the reason…" | Pass |
| US2 | AC4 the recording not saved | `WorklistPage.spec.tsx` "says that the item can be recorded…", `AddAssetDialog.spec.tsx` "starts a word with the host's tags…" | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A rule that a new item cannot meet | mock `worklist.spec.ts` "has no line where a new item cannot help…" | Pass |
| The same need of two rules | mock `worklist.spec.ts` "says what the rules ask for…" | Pass |
| A text too long for the rule | mock `worklist.spec.ts` "a text that is too long does not count…" and the four after it | Pass |
| Closing while the item is created or its audio uploaded | `AddAssetDialog.spec.tsx` "cannot be closed while…", "stays busy while the audio…"; `WorklistPage.spec.tsx` "keeps the dialog open while…" | Pass |
| Cancel gives focus back | `WorklistPage.spec.tsx` "keeps the dialog open with the reason…" | Pass |

## 5. Manual & Exploratory Checklist

- [x] 375px light and dark, 1280px light, in headless Chromium on the mock dev server, with a requirement list put in: the page
  is no wider than the screen with the list, the dialog and the list after a create; the table scrolls in its own region; "Add",
  create "zebra", the line goes from 10 to 9, "zebra" is listed, focus is on "To record"
- [ ] Against the real API
- [ ] A screen reader on a line and its button

## 6. Results

Fast mode: lint, typecheck and the touched folders' tests per commit (counts in each commit's `Gates` line). The full
`npm run verify` and its counts are in the TESTSPEC, section 7.

## 7. Known Gaps & Risks

- An item that does not match the line (another tag, a longer text) can be created from it: the dialog says what is needed, and
  does not check it.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
