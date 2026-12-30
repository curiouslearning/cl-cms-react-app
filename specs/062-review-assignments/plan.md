# Implementation Plan: Review assignments and checklists (web)

**Branch**: `62-review-assignments` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md) | **Issue**: curiouslearning/cl-cms-express-api#62

## Summary

Two pages on `/api/review-assignments`: the list with "New assignment" (S42), and one assignment with its checklist,
its change and its cancelling (S43). The audit log knows the kind `review-assignment`.

## Technical Context

React 19, TypeScript strict, MUI, React Router, Jest with Testing Library and `jest-axe`. No new dependency. Contract: the
API repository's `specs/062-review-assignments/contracts/review-assignments.md` and its `docs/openapi.yaml`.

## Constitution Check

- I. Strict types: the client decodes every field; an unknown state, checklist or verdict is refused.
- II. Features: `src/features/review-assignments` with its `index.ts`. The review statuses' words move from the library
  feature to `src/shared/lib/reviewLabels.ts`, as a lazy page can't import another feature's chunk.
- III. Tests first, each rule once at its lowest layer: addresses, words and answers in `model/*.spec.ts`, requests in
  `http/reviewAssignments.spec.ts`, the mock's rules in `mock/reviewAssignments.spec.ts`, behaviour in the pages' specs.
- IV. Gates: fast mode per commit, `npm run verify` once at the end.
- V. UI: MUI and theme tokens, the shared building blocks; one new menu icon.
- VI. Accessibility: both addresses join the axe sweep and the label check; states are words in chips; the next item's
  heading takes the focus after a save, and the first field with a problem after a refusal.
- VII. One lazy chunk, prefetched like the other menu pages.
- VIII. Spec Kit straight through; the living documents last.
- IX. No dependency.

No violation, before or after the design.

## Design

- `src/shared/api`: the types, `ReviewAssignmentsApi`, `http/reviewAssignments.ts`, `mock/reviewAssignments.ts` with two
  sample assignments; `invalidFieldOf` in `errors.ts` reads the field a 400 names.
- `model/assignmentParams.ts` (the list's address), `assignmentWords.ts` (states, progress, questions, the next open
  item), `answers.ts` (what is written, what an answer lacks, which answers a check takes), `formProblem.ts`.
- `components/AssignmentsPage.tsx`, `NewAssignmentDialog.tsx`, `AssignmentForm.tsx` (what both forms share),
  `AssignmentPage.tsx`, `ItemList.tsx`, `ItemPanel.tsx`, `CheckForm.tsx`, `AssignmentActions.tsx`.
- Shell: `NAV_ITEMS`, the routes, `lazyPages`, `sectionLoaders`, `PREFETCH_TARGETS`, the icon.

## Decisions

- **Recordings** play through the browser's own audio element, as on the outside reviewer's page: the library's play
  button belongs to the library's lazy chunk. Rejected: moving it to `shared`, a change to a page this feature leaves alone.
- **The range's count** comes from the library list's total; no new endpoint.
- **Answers are sent one by one**, as the API takes them. A refusal halfway keeps the rest on screen.
