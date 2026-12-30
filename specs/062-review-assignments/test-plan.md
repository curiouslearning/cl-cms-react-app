# Test Plan: Review assignments and checklists

**Feature**: `specs/062-review-assignments/` | **Branch**: `62-review-assignments` | **Date**: 2026-12-30
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run and seen in a browser on sample data; the open checks are in section 5)

## 1. Scope

### In scope

- The list, "New assignment", one assignment with its checklist, its change and its cancelling; the audit log's kind
  "Review assignments"; client, mock and fixtures.

### Out of scope

- The API's rules (its TESTSPEC section 51). Games, asking for a new recording, outside reviewers (slices 2 to 4).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event | `src/features/review-assignments/components/*.spec.tsx` |
| Domain logic | Jest | `src/features/review-assignments/model/*.spec.ts` |
| Client and mock | Jest | `src/shared/api/http/reviewAssignments.spec.ts`, `src/shared/api/mock/reviewAssignments.spec.ts`, `src/test/contractFixtures.spec.ts` |
| Whole app | Jest, `jest-axe` | `src/app/a11y.<role>.spec.tsx`, `prefetch.spec.ts`, `navLabels.spec.tsx`, `layout/*.spec.*` |
| Browser | Headless Chromium-based browser, sample data | section 6 |

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file and test |
| --- | --- | --- |
| US1 | AC1, AC2 the form, the count, the new assignment | `AssignmentsPage.spec.tsx` "counts the items, assigns the range…" |
| US1 | AC2 what was left out | `AssignmentsPage.spec.tsx` "says that %i were left out" |
| US1 | AC3 at its field, the typing kept | `AssignmentsPage.spec.tsx` "names what is missing…", "shows the API's refusal…" |
| US2 | AC1, AC2 the questions, the next item | `AssignmentPage.spec.tsx` "asks about the text and the recording…" |
| US2 | AC3 the comment | `AssignmentPage.spec.tsx` "needs an answer to each question…" |
| US2 | AC4 an item that changed | `AssignmentPage.spec.tsx` "loads an item that changed again…" |
| US2 | AC5 deleted or removed | `AssignmentPage.spec.tsx` "lets a deleted item only be skipped…", `answers.spec.ts` |
| US2 | AC5 an answered recording removed | `AssignmentPage.spec.tsx` "does not stop the other checks…" |
| US2 | AC6 cancelled meanwhile | `AssignmentPage.spec.tsx` "shows what was written when…" |
| US3 | AC1 the reader's own first | `AssignmentsPage.spec.tsx` "opens on the reader's own…" |
| US3 | AC2 the filters | `AssignmentsPage.spec.tsx` "shows everyone's…", `assignmentParams.spec.ts` |
| US3 | AC3, AC4 reading only | `AssignmentsPage.spec.tsx` "shows a contributor…", `AssignmentPage.spec.tsx` "is read only for…" |
| US4 | AC1, AC2 the change | `AssignmentPage.spec.tsx` "changes the title, the due date…" |
| US4 | AC3 cancelling | `AssignmentPage.spec.tsx` "cancels after asking" |

## 4. Edge Cases & Negative Tests

| Case | Covered by |
| --- | --- |
| Nothing assigned; nothing matches; a page past the end; a failed list | `AssignmentsPage.spec.tsx` |
| Nothing to assign in the range's kind | `AssignmentsPage.spec.tsx` |
| An address of no assignment, or that is no id | `AssignmentPage.spec.tsx` |
| Typing, choosing another item or submitting again while answers are saved | `AssignmentPage.spec.tsx` |
| 500 items: the keyboard, the scrolling, the rendering | `ItemList.spec.tsx` |
| Skipping after "Yes" or "Problem" | `AssignmentPage.spec.tsx`, `answers.spec.ts` |
| Long titles at 375 px | Browser (section 6) |

## 5. Manual & Exploratory Checklist

- [x] Light and dark at 1440 x 900 and 375 x 812, on sample data
- [ ] Hearing a recording and seeing a letter's picture on the page (the sample assignments have neither)
- [ ] Screen reader: the questions, the item list, the progress after a save
- [ ] Safari and Firefox
- [ ] SC-001 and SC-002, with a person who has not seen the pages
- [ ] Against a real API

## 6. Results

In a headless browser (Brave, with outside addresses blocked) on sample data, in light and dark at both sizes: the list,
the sample's overdue assignment opened, an assignment refused with fields missing and then made with a long title, "Problem" refused without a comment and then
saved, the next item opened with the focus on its heading, the change dialog, the assignment cancelled. No console
error, no request to another host, no page wider than the screen.

Fast mode for each commit (counts in its `Gates` line).
The full gates (`CI=true npm run verify`), in the gate container (`node:22-bookworm-slim`), on `75b369b2`: one run, passed
from end to end. They were not run again after the first independent review's fixes: on `a6b7bf07`, with `develop` merged,
typecheck, lint, `specs:check` and 4522 of 4522 tests in the 128 suites of what the branch touches passed; CI runs the rest
(all tests with coverage, the build and the size) on the pull request. After the
second review, on `10be6398`: typecheck, lint and 4214 of 4214 tests in 90 suites. The table is the run on `75b369b2`.

| Gate | Result |
| --- | --- |
| lint, typecheck, build | Pass |
| tests | 311 of 311 suites, 7258 of 7258 tests; coverage 94.79%, 87.88%, 96.95%, 96.54% |
| size | Pass: initial JS 139.76 kB gzip (budget 150 kB), 92 chunks, no cycles |

## 7. Known Gaps & Risks

- The API's part must be released first: without it the pages can't load.
- The list has 500 items at most in one assignment, all rendered; not measured on a slow phone.
- A dialog can't be closed while its request hangs, as no request of the web client has a time limit (as in #65).
- Follow-up: the "Previous" and "Next" links under a list are written out in several features and could move to `src/shared/ui`, as the
  form dialog and the titled panel did (first review, Low 1).
