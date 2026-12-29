# Tasks: Review status of library items and recordings (web)

**Input**: [spec.md](spec.md), [plan.md](plan.md). Git Issue #40. Tests are mandatory: each task's cases are written and
seen failing before its code. One commit per task, fast mode. Source comments say "Git Issue 40", never "#" and the number.

## Phase 1: Client and mock (blocks every story)

- [X] T001 The types, `reviews`, `addReview`, `addRecordingReview` and the list's `review` over HTTP
  (`src/shared/api/http/library.ts`, `libraryDto.ts`) and in the mock (`src/shared/api/mock/reviews.ts`), with the contract
  snapshot from the API branch. Tests: `http/libraryDto.spec.ts`, `http/library.spec.ts`, `http/createHttpApi.spec.ts`,
  mock `library.spec.ts`

## Phase 2: Find items by state (US1)

Independent test: "Review: Not reviewed" lists only such items, and each row says its state.

- [X] T002 [US1] The words of the states (`src/features/library/model/reviews.ts`), the "Review" column
  (`components/AssetTable.tsx`) and select (`components/AssetFilterBar.tsx`), and the address
  (`model/libraryParams.ts`, `components/LibraryPage.tsx`). Tests: their specs

## Phase 3: An item's state and history (US2)

Independent test: a state set on a word shows in the panel, the row and the history.

- [X] T003 [US2] "Review status" in the panel, the history and the form (`components/AssetReviews.tsx`,
  `components/AssetDetail.tsx`). Tests: `AssetReviews.spec.tsx`, one case in `LibraryPage.spec.tsx` for the row

## Phase 4: A recording's state and history (US3)

Independent test: a state set on version 1 leaves version 2 and the item as they were.

- [X] T004 [US3] Each recording's state, history and form (`components/AssetRecordings.tsx`). Tests:
  `AssetRecordings.spec.tsx`

## Phase 5: Documents

- [ ] T005 `docs/specs/UISPEC.md` (the library's screens) and its fragment
- [ ] T006 `docs/specs/DEVSPEC.md` (client, library, mock) and its fragment
- [ ] T007 `docs/specs/PRD.md` (R-61 for the web) and its fragment
- [ ] T008 `docs/specs/TESTSPEC.md` and its fragment
- [ ] T009 `CHANGELOG.md` and `test-plan.md`

## Dependencies

T001 → T002 → T003 → T004 → T005 to T009. MVP: T001 to T003. No task runs in parallel with another: they share the
library's components.
