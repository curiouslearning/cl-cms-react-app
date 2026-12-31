# Test Plan: Review assignments, slice 2: finished, changed and half-answered

**Feature**: `specs/197-review-assignments-slice2/` | **Branch**: `62-review-assignments-slice2` | **Date**: 2026-12-30
**Spec**: [spec.md](./spec.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Built; the full run is CI's on the pull request

## 1. Traceability

`Page` is `src/features/review-assignments/components/AssignmentPage.spec.tsx`.

| Acceptance criterion | Spec file → test name |
| -------------------- | --------------------- |
| US1.1 a Done one is changed, not cancelled | Page → "offers no cancelling of a done one, which can still be changed" |
| US1.2 it became Done meanwhile | Page → "shows one that was finished meanwhile as done, and does not cancel it"; `mock/reviewAssignments.spec.ts` → "does not cancel one that is done, …" |
| US1.3 cancelling an open one | Page → "cancels after asking" (unchanged) |
| US2.1 assign what changed | `AssignmentsPage.spec.tsx` → "assigns what changed since its review, counted as the library filters it" |
| US2.2, US2.3 the item says so until it is answered | Page → "says so until the text and the recording are answered", "asks again what was answered before it changed, and takes the same answer"; `mock/reviewAssignments.spec.ts` → "assigns what changed since its review, …" |
| T010 to T013, after the review | Page → "does not pass an answered item that changed when nothing is chosen, …", "says with the checklist "%s" what it cannot clear, …", "has nothing to save once a comment typed on such a check is taken out again", "clears an answer not saved when the item changed …", "clears only the answer about a recording that was replaced meanwhile"; `AssignmentsPage.spec.tsx` → "says when the range has changed items that "Audio only" cannot clear" |
| T015, T016, after the second review | Page → "leaves nothing to save of an answer cleared …", "does not pass an answered item …" (its toast), "claims nothing about the items when it cannot read which ones changed"; `assignmentWords.spec.ts` → "says at the end what is still marked changed" |
| US3.1, US3.5 save a part, finish later | Page → "saves an item answered in part, which comes round again until the rest is answered"; `assignmentWords.spec.ts` |
| US3.2 the only item left | Page → "stays on the only item left when it is saved in part, and says so" |
| US3.3, US3.4 what an answer lacks | Page → "needs an answer, and a comment for a problem or a skip" |
| FR-006 one pair of buttons | `src/shared/ui/pager-button.spec.tsx`; the five lists' own specs, unchanged |
| An API without the marks | `http/reviewAssignments.spec.ts` → "reads what changed since its review, and nothing from an API that does not say" |

## 2. Results (light mode)

| Gate | Result |
| ---- | ------ |
| lint, typecheck | 0 errors |
| The five features, `src/shared/ui`, the client and mock of review assignments, `src/test`, source rules (T004) | 3145 of 3145 |
| `src/features/review-assignments`, its client and mock, `src/test` (T010 to T013) | 163 of 163 at T013 |

Coverage, build and the size budget were not run on this machine; CI's `verify` runs them.

## 3. Not checked

- The pages in a browser, and the web against the real API.
