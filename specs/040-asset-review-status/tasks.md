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

- [X] T005 `docs/specs/UISPEC.md` (the library's screens) and its fragment
- [X] T006 `docs/specs/DEVSPEC.md` (client, library, mock) and its fragment
- [X] T007 `docs/specs/PRD.md` (R-61 for the web) and its fragment
- [X] T008 `docs/specs/TESTSPEC.md` and its fragment
- [X] T009 `CHANGELOG.md` and `test-plan.md`

## Phase 6: The web review's findings (29 December 2026)

Each has its failing test first and its own commit; UISPEC and DEVSPEC change with the behaviour.

- [X] T010 (M3) The mock's "changed since" follows the API's content fields per type (`src/shared/api/mock/library.ts`)
- [X] T011 (M1) What is typed while a save runs stays (`components/AssetReviews.tsx`)
- [X] T012 (M2) Each review form is named for what it is about
- [X] T013 (M4) A 404 at save says the item or recording no longer exists and offers Reload
- [X] T014 (L1) A changed field clears the refusal and an earlier error
- [X] T015 (L2) "Problem found needs a comment" is said before the save
- [X] T016 (L3) A typed draft survives closing and reopening the form
- [X] T017 (L6) The list uses `ReviewChip` (`components/AssetTable.tsx`); no behaviour changes
- [X] T018 (L5) The row says that the item changed since its review
- [X] T019 (L7) DEVSPEC, the client's table: the tag of Git Issue #39 stands after its call
- [X] T020 (L8) Missing tests: a double submit, a save that takes the row out of the filter and empties the last page, focus after
  the API's refusal
- [X] T021 "Changed since its review" is content only (george, 29 December 2026; the API's D8): the mock follows the API's
  marker, field by field
- [X] T022 The content marker of the API review (its M1): sent with every review, its 409 handled like the 404; the paged history
- [X] T023 TESTSPEC counts, the test plan and the changelog
- [X] T024 References to the API's folder follow its new number, 174
- [X] T025 The full gates after the review, in the TESTSPEC fragment and the test plan

## The second review of the branch

- [X] T026 The filter offers "Changed since its review" (`review=changed`)
- [X] T027 A recording says that its item changed since its review, as the API does
- [X] T028 Drafts and a running save survive "Hide recordings"
- [X] T029 The item stays on screen when reading it again fails, so a draft survives
- [ ] T030 A form whose item was read again with other content drops the old message, and says so when it holds a draft
- [ ] T031 An empty history says so when only the newest entries were read
- [ ] T032 TESTSPEC counts, the test plan and the changelog
- [ ] T033 The full gates, in the TESTSPEC fragment and the test plan

Not changed (L4): an API rolled back to before this change ignores the filter; `test-plan.md`, section 7.

## Dependencies

T001 → T002 → T003 → T004 → T005 to T009. MVP: T001 to T003. No task runs in parallel with another: they share the
library's components.
