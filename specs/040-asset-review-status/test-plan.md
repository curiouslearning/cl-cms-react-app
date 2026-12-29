# Test Plan: Review status of library items and recordings (web)

**Feature**: `specs/040-asset-review-status/` | **Branch**: `40-asset-review-status` | **Date**: 2026-12-29
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (section 5 is partly open)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1 to US3 of Git Issue #40's web part: the state on the list with its filter, an item's state, history and form, and
  the same for one recording.

### Out of scope

- What the API keeps, who may set what, and tokens: tested in cl-cms-express-api (`specs/174-asset-review-status`).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event, on the mock API | `src/features/library/components/` |
| Domain logic | Jest | `src/features/library/model/libraryParams.spec.ts` |
| Client and mock | Jest | `src/shared/api/http/`, `src/shared/api/mock/library.spec.ts` |
| Contract | Jest over the API's schemas | `src/test/contractFixtures.spec.ts` |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |
| Manual / exploratory | Browser (see §5) | n/a |

**Environments**: Node 22, jsdom (automated); a headless Chromium browser on the sample data (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Status |
| --- | --- | --- | --- |
| US1-1, US1-2, US1-3 | The state on each row; the filter in the address; clearing it | `LibraryPage.spec.tsx` → "says the review state of each row, and the filter finds and clears it"; `AssetFilterBar.spec.tsx` (the options) | ✅ Pass |
| US2-1, US2-4 | The state, when, and that the item changed since (its row says it too) | `AssetReviews.spec.tsx` → "says the state and when it was set, and that the item changed since"; `LibraryPage.spec.tsx` → "says the review state of each row, and the filter finds and clears it"; what counts: mock `library.spec.ts` → the three "counts …" cases | ✅ Pass |
| FR-008 | A review names the content on the panel; 409 and 404 say so and offer Reload | `AssetReviews.spec.tsx` → "sends the marker of the content on screen, and says so and offers Reload when it changed since", "says that the item no longer exists on a 404, and Reload reads the panel again"; mock `library.spec.ts` → "refuses a review of an item or a recording whose content is not the one it names" | ✅ Pass |
| US2-2 | Set a state; the panel, the history and the row show it | `AssetReviews.spec.tsx` → "sets a state with a comment: the section and the history show it, the page is told, focus stays", "keeps the state for a comment alone"; `LibraryPage.spec.tsx` → "shows a state set in the panel on the row too (Git Issue 40)" | ✅ Pass |
| US2-3 | The two refusals, at the field | `AssetReviews.spec.tsx` → "sends nothing without a state or a comment, nor a problem without a comment, and says why at the comment" | ✅ Pass |
| US2-5 | A contributor reads, without names or form | `AssetReviews.spec.tsx` → "gives a contributor the state and the history without names, and no form" | ✅ Pass |
| US2-6 | An entry a token made | `AssetReviews.spec.tsx` → "reads the history only when opened: newest first, with the comment, who, and whether a token did it" | ✅ Pass |
| US3-1, US3-2 | Each recording's own state and history, and that its item changed since | `AssetRecordings.spec.tsx` → "sets one recording's review state, apart from the other's and the item's (Git Issue 40)", "says on a recording that its item changed since its review (Git Issue 40)" | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A failed save; a failed history | `AssetReviews.spec.tsx` → "shows a refusal and keeps what was typed; a failed history has "Try again"" | ✅ |
| Typing while a save runs; closing and reopening the form; two presses; focus after a refusal | `AssetReviews.spec.tsx` → "keeps what is typed while a save runs: only what was sent is cleared", "keeps a draft when the form is closed and opened again, and a save still running with it", "sends one review for two presses, and keeps focus on the button after a refusal" | ✅ |
| A save that takes the row out of the filter and empties the last page | `LibraryPage.spec.tsx` → "drops a row that no longer matches the review filter, and a last page left empty, while the panel keeps the item" | ✅ |
| A history longer than the 200 entries read | `AssetReviews.spec.tsx` → "says when only the newest entries of a long history are shown" | ✅ |
| Hiding the recordings with a draft, a running save and a player | `AssetRecordings.spec.tsx` → "keeps a draft and a running save when the list is hidden, stops a player, and reads the list again when shown (Git Issue 40)" | ✅ |
| Reading the item or the recordings again fails | `AssetReviews.spec.tsx` → "keeps the item and the draft on screen when the Reload fails, until "Try again" reads it", "keeps a recording's draft when its list can't be read again" | ✅ |
| A draft about content that was read again since | `AssetReviews.spec.tsx` → "drops the message about old content when the panel is read again by another way, and speaks of a draft only" | ✅ |
| None of the entries read is about this item | `AssetReviews.spec.tsx` → "does not say "No reviews yet" when older entries were not read" | ✅ |
| An API without review states; a malformed filter in the address | `libraryDto.spec.ts`, `libraryParams.spec.ts` | ✅ |
| Accessibility of the open form with an error | `AssetReviews.spec.tsx` → "has no accessibility violations with the form open and refused"; `AssetRecordings.spec.tsx` → "has no accessibility violations with the list open" | ✅ |

## 5. Manual & Exploratory Checklist

- [x] On the sample data, headless, 29 December 2026: the column, the filter, the refusal, a save, a recording's review and a
  contributor's view; light and dark at 1360 px, light at 375 px (the page does not scroll sideways, the table does)
- [ ] The changes after the review of the branch (T010 to T031), in a browser
- [ ] Against the API
- [ ] Keyboard-only and screen reader: the button's expanded state, the form's error, the toast
- [ ] Firefox and Safari

## 6. Results

Fast mode (Git Issue #143): lint, typecheck and the touched folders' specs at every commit, on the host. The full
`CI=true npm run verify` passed in the gate container (`node:22-bookworm-slim`) on 29 December 2026 at `14ef492`: 289 suites,
6712 tests, 139.12 kB of the 150 kB startup budget.

## 7. Known Gaps & Risks

- The API must be released first: with an older API every item reads "Not reviewed", the filter is ignored and the history
  fails to load.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
